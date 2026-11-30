"""Two-voice narration pipeline for the STS film (Fish Audio), adapted from the PetoiX pipeline.

  python narrate2.py plan
  python narrate2.py gen   <model> <dir> [scene_ids]      generate missing/changed parts (hash-cached, billed once)
  python narrate2.py check <dir> [scene_ids]              Whisper-verify parts against the script
  python narrate2.py redo  <model> <dir> part1,part2      regenerate named parts (old take kept in <dir>/alt)
  python narrate2.py build <dir>                          trim, slow (rubberband), pause-shape, join -> <dir>/scene_<id>.wav + timing.json

Each scene is split into sentence groups under 270 bytes so a Fish request is a single chunk (no short tail chunk,
which caused run-on babble in the PetoiX run). Voices are never time-stretched (it sounded robotic); build() trims run-on words, caps long pauses
and joins the parts into one file per scene with word-level timings for the visuals.
"""
import hashlib, json, math, os, re, shutil, subprocess, sys, difflib, time
import numpy as np
import librosa, soundfile as sf, requests

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from script import SCENES, SPOKEN

ENVF = os.environ.get("FISH_ENV_FILE", os.path.join(HERE, ".env"))  # .env with FISH_API_KEY=... (never committed)
ENV = dict(l.strip().split("=", 1) for l in open(ENVF) if "=" in l) if os.path.exists(ENVF) else dict(os.environ)
KEY = ENV["FISH_API_KEY"]
# Fish Audio voice-clone model ids are personal; set them in the environment
VOICES = {"bryan": os.environ.get("FISH_VOICE_BRYAN", ""), "priyanka": os.environ.get("FISH_VOICE_PRIYANKA", "")}
TEMPO = {"bryan": 1.0, "priyanka": 1.0}            # natural speed: no time-stretch (user: stretching sounded robotic)
TEMPO_SCENE = {}
SENT_PAUSE = {"bryan": 0.0, "priyanka": 0.0}     # minimum pause at sentence ends (s, after stretch)
PART_GAP = 0.12
PAUSE_CAP = 0.36
MAX_BYTES = 270
SR = 44100
API = "https://api.fish.audio"
PARAMS = dict(format="wav", sample_rate=SR, latency="normal", normalize=True, language="en-US",
              chunk_length=300, temperature=0.7, top_p=0.7,
              prosody={"speed": 1.0, "volume": 0, "normalize_loudness": True})

SC = {s["id"]: s for s in SCENES}

# Delivery direction for Bryan's lines (Fish drama-3 plain-language directions; not spoken, not in captions)
DIRECTIONS = {
    "hook": "curious storyteller, warm, lively, drawing the listener in", "title": "friendly, warm, upbeat introduction",
    "vectors": "clear, engaged teacher, a little wonder", "shards": "clear, engaged teacher", "summary": "engaged teacher, a little playful",
    "stale": "concerned, explaining a problem clearly", "bytes": "practical, matter-of-fact, lively", "goals": "focused, confident, energetic",
    "survey_intro": "curious, appreciative, clear", "survey_1": "curious, appreciative, clear", "survey_2": "curious, appreciative, clear",
    "survey_3": "curious, appreciative, clear", "survey_4": "curious, appreciative, clear", "survey_5": "curious, appreciative, clear",
    "survey_6": "curious, appreciative, clear", "survey_gap": "thoughtful, building to a point", "insight": "thoughtful, then a spark of realization",
    "sketch": "engaged teacher, clear and lively, a little playful", "architecture": "clear, confident walkthrough", "hybrids": "clear and brisk",
    "impl": "practical, proud of the build, clear", "example": "storyteller, suspenseful then satisfied", "setup": "serious, precise, fair-minded",
    "results": "confident and quietly pleased, energetic but natural", "cost": "honest and balanced",
    "cameo_a": "friendly, confident, answering a good question", "limits": "honest, thoughtful, calm", "conclusion": "warm, confident, clear",
    "future": "forward-looking, optimistic", "thanks": "warm, grateful, smiling",
    "recall2": "friendly, confirming, clear", "results2": "confident and quietly pleased, energetic but natural",
    # Dr. Kumar (calm direction keeps her near her natural pitch)
    "kumar_intro": "calm, warm, natural speaking voice, a little playful", "kumar_recall": "calm, warm, natural speaking voice, checking her understanding",
    "kumar_bytes": "calm, warm, natural speaking voice, genuinely puzzled", "kumar_survey": "calm, warm, natural speaking voice, a little skeptical",
    "kumar_sketch": "calm, warm, natural speaking voice, curious, interrupting gently", "kumar_hybrids": "calm, warm, natural speaking voice, genuinely curious",
    "kumar_big": "calm, warm, natural speaking voice, curious", "cameo_q": "calm, warm, natural speaking voice, a sharp but friendly question",
    "kumar_limits": "calm, warm, natural speaking voice, fair and curious", "cameo_end": "calm, warm, natural speaking voice, inviting",
    "kumar_bye": "calm, warm, natural speaking voice, proud and warm",
}
MODEL_FOR = {"bryan": "drama-3", "priyanka": "drama-3"}
PACE = "brisk, energetic, natural YouTube-explainer pace"
# inline delivery changes inside a scene: (script phrase, direction) -> "[direction] " inserted before the phrase
INLINE = {
    "hook": [("Then a pile", "leaning in, a little suspense"), ("The answer was", "quieter, a beat of disappointment"),
             ("So: can search", "curious, posing the big question")],
    "title": [("Stick around", "playful, inviting")],
    "vectors": [("Think of it", "lighter, a helpful analogy"), ("Our data is", "matter-of-fact")],
    "stale": [("But new passages", "the problem appears, a little concerned")],
    "recall2": [("Four new answers", "slow and clear, landing the point")],
    "bytes": [("Bytes", "punchy")],
    "survey_gap": [("To our knowledge", "slower, emphatic")],
    "insight": [("But there's a mismatch", "a spark of realization"), ("Sketch the arrivals", "confident and emphatic")],
    "sketch": [("That's four hundred", "impressed")],
    "example": [("But sketches", "a hopeful turn"), ("Recent recall", "satisfied, triumphant but natural")],
    "results2": [("The best rival", "building"), ("The three misses", "honest and calm"), ("And remember", "pleasantly surprised")],
    "cost": [("But there's a cost", "honest, serious"), ("Based on these", "confident recommendation")],
    "cameo_a": [("Many cheap", "warm, landing the point")],
    "limits": [("And this is a simulator", "candid")],
    "conclusion": [("Back in our library", "warm, smiling callback")],
    "thanks": [("Thank you", "warm and sincere")],
}

def directed(sid, t):
    pace = "conversational pace" if SC[sid]["speaker"] == "priyanka" else PACE
    out = f"[{DIRECTIONS[sid]}, {pace}] {t}" if sid in DIRECTIONS else t
    for ph, d in INLINE.get(sid, []):
        sp = spoken(ph)
        i = out.find(sp)
        if i > 0:
            out = out[:i] + f"[{d}] " + out[i:]
    return out


def spoken(t):
    for a, b in SPOKEN:
        t = re.sub(r"\b" + re.escape(a) + r"\b", b, t)
    return t


def sentences(t):
    return [s for s in re.split(r'(?<=[.?!:])\s+(?=[A-Z"])', t.strip()) if s]


def parts(sid):
    sc = SC[sid]
    disp = sentences(sc["text"])
    b = [len(spoken(s).encode()) + 1 for s in disp]
    n = len(b)
    k = max(1, math.ceil(sum(b) / MAX_BYTES))
    while True:
        best = None
        def rec(start, groups, acc):
            nonlocal best
            if groups == 1:
                g = acc + [(start, n)]
                worst = max(sum(b[a:c]) for a, c in g)
                if best is None or worst < best[0]:
                    best = (worst, g)
                return
            for cut in range(start + 1, n - groups + 2):
                rec(cut, groups - 1, acc + [(start, cut)])
        rec(0, k, [])
        if best[0] <= MAX_BYTES or k >= n:
            break
        k += 1
    return [(" ".join(disp[a:c]), spoken(" ".join(disp[a:c]))) for a, c in best[1]]


def all_parts(ids):
    for sid in ids:
        for k, (d, t) in enumerate(parts(sid), 1):
            yield sid, k, d, t


def credit():
    return requests.get(f"{API}/wallet/self/api-credit", headers={"Authorization": f"Bearer {KEY}"}, timeout=30).json().get("credit")


def synth(model, voice, text, path, force=False):
    body = dict(PARAMS, text=text, reference_id=VOICES[voice])
    h = hashlib.sha1(json.dumps([model, body], sort_keys=True).encode()).hexdigest()[:12]
    meta = path + ".json"
    if not force and os.path.exists(path) and os.path.exists(meta) and json.load(open(meta)).get("hash") == h:
        return "cached", 0
    for attempt in range(4):
        r = requests.post(f"{API}/v1/tts", json=body, timeout=300,
                          headers={"Authorization": f"Bearer {KEY}", "model": model, "Content-Type": "application/json"})
        if r.status_code == 200 and len(r.content) > 1000:
            open(path, "wb").write(r.content)
            json.dump({"hash": h, "model": model, "voice": voice, "text": text, "bytes": len(text.encode()),
                       "time": time.strftime("%Y-%m-%d %H:%M:%S")}, open(meta, "w"), indent=1)
            return "ok", len(text.encode())
        if r.status_code in (429, 503):
            time.sleep(4 * 2 ** attempt); continue
        raise SystemExit(f"TTS failed {r.status_code}: {r.text[:300]}")
    raise SystemExit("TTS failed after retries")


def gen(model, d, ids, names=None, force=False):
    os.makedirs(d, exist_ok=True)
    print("credit before:", credit())
    sent = 0
    for sid, k, _, t in all_parts(ids):
        name = f"{sid}__p{k}"
        if names and name not in names:
            continue
        path = os.path.join(d, name + ".wav")
        if force and os.path.exists(path):
            os.makedirs(os.path.join(d, "alt"), exist_ok=True)
            n = len([f for f in os.listdir(os.path.join(d, "alt")) if f.startswith(name)])
            shutil.copy(path, os.path.join(d, "alt", f"{name}_take{n + 1}.wav"))
        spk = SC[sid]["speaker"]
        use_model = MODEL_FOR.get(spk, model) if model == "auto" else model
        if use_model == "drama-3":
            t = directed(sid, t)
        st, by = synth(use_model, spk, t, path, force)
        sent += by
        print(f"{name}: {st}")
    print(f"sent {sent} bytes on {model} (~${sent * 15 / 1e6:.4f} at s2.1-pro rates)")
    print("credit after:", credit())


# ---------------- verification ----------------
VOCAB = ("Panhapiseth Lim, Priyanka Kumar, MS MARCO, Sentence-Transformers, coordinator, shards, recall, epoch, SPFresh, SOSP, "
         "DeDrift, ICCV, Gottesbüren, VLDB, LIRA, RaBitQ, SIGMOD, Big-ANN, NeurIPS, STS plus R, STS plus A, Faiss, HNSW, k-means.")
NUM = {"1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "10": "ten", "13": "thirteen", "14": "fourteen",
       "12": "twelve", "16": "sixteen", "19": "nineteen", "29": "twenty nine", "31": "thirty one", "32": "thirty two",
       "48": "forty eight", "50": "fifty", "90": "ninety", "98": "ninety eight", "200": "two hundred", "800": "eight hundred",
       "384": "three hundred eighty four", "491": "four hundred ninety one", "492": "four hundred ninety two",
       "1000": "thousand", "2023": "twenty twenty three", "2024": "twenty twenty four", "2025": "twenty twenty five",
       "100": "hundred", "25": "twenty five", "30": "thirty", "11": "eleven", "17": "seventeen"}


ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def int_words(n):
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + ("" if n % 10 == 0 else " " + ONES[n % 10])
    if n < 1000:
        return ONES[n // 100] + " hundred" + ("" if n % 100 == 0 else " " + int_words(n % 100))
    if 2000 <= n < 2100:
        return "twenty " + (int_words(n % 100) if n % 100 >= 10 else "oh " + ONES[n % 100])
    if n < 100000:
        return int_words(n // 1000) + " thousand" + ("" if n % 1000 == 0 else " " + int_words(n % 1000))
    return str(n)


HOMO = {"limb": "lim", "brian": "bryan", "root": "route", "roots": "routes", "bic": "big"}


def norm(t):
    t = t.lower().replace("2.5", "two and a half").replace("percentage", "percent").replace("%", " percent").replace("i am ", "i'm ").replace("gottesburen", "gottesbüren")
    t = re.sub(r"(\d)[, ](\d{3})\b", r"\1\2", t)
    t = re.sub(r"(\d+)\.(\d+)", lambda m: m.group(1) + " point " + " ".join(m.group(2)), t)
    t = re.sub(r"\bsts\s*\+\s*", "sts plus ", t)
    t = re.sub(r"\b5500\b", "fifty five hundred", t)
    t = re.sub(r"(\d+)(st|nd|rd|th)\b", lambda m: m.group(1), t)
    t = re.sub(r"\d+", lambda m: int_words(int(m.group(0))), t)
    toks = re.findall(r"[a-zü0-9']+", t.replace("-", " "))
    out = [HOMO.get(x, x) for x in toks]
    out = [{"tenth": "ten", "10th": "ten"}.get(x, x) for x in out]
    return out


def real_diffs(diffs):
    """Drop diffs that are only spacing/compounding differences."""
    keep = []
    for x, y in diffs:
        if x.replace(" ", "") == y.replace(" ", ""):
            continue
        keep.append((x, y))
    return keep


_model = None


def asr(path):
    global _model
    import whisper, torch
    if _model is None:
        _model = whisper.load_model("medium.en", device="cuda" if torch.cuda.is_available() else "cpu")
    audio = whisper.load_audio(path)
    pad = 0.25
    z = np.zeros(int(pad * 16000), dtype=audio.dtype)
    r = _model.transcribe(np.concatenate([z, audio, z]), language="en", word_timestamps=True, temperature=0.0,
                          condition_on_previous_text=False, initial_prompt=VOCAB)
    hop = 160
    env = np.sqrt(np.convolve(audio ** 2, np.ones(hop) / hop, mode="same"))[::hop]
    voiced = np.where(env > env.max() * 0.01)[0]
    end_voiced = (voiced[-1] + 1) * hop / 16000 if len(voiced) else len(audio) / 16000
    return [{"w": w["word"].strip(), "s": round(w["start"] - pad, 3), "e": round(w["end"] - pad, 3)}
            for seg in r["segments"] for w in seg["words"]
            if w["end"] - w["start"] > 0.025 and w["start"] - pad < end_voiced - 0.03]


def check(d, ids):
    res_path = os.path.join(d, "asr.json")
    res = json.load(open(res_path, encoding="utf-8")) if os.path.exists(res_path) else {}
    bad = []
    for sid, k, disp, _ in all_parts(ids):
        name = f"{sid}__p{k}"
        path = os.path.join(d, name + ".wav")
        mtime = os.path.getmtime(path)
        if name not in res or res[name].get("mtime") != mtime:
            res[name] = {"mtime": mtime, "words": asr(path)}
        heard = " ".join(w["w"] for w in res[name]["words"])
        a, b = norm(disp), norm(heard)
        sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
        diffs = real_diffs([(" ".join(a[i1:i2]), " ".join(b[j1:j2])) for op, i1, i2, j1, j2 in sm.get_opcodes() if op != "equal"])
        res[name]["diffs"] = diffs
        print(f"{name}: " + ("OK" if not diffs else "; ".join(f"'{x}'->'{y}'" for x, y in diffs)))
        if diffs:
            bad.append(name)
    json.dump(res, open(res_path, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print("parts with differences:", ",".join(bad) or "none")
    return bad


# ---------------- trim, stretch, join ----------------
def speech_bounds(y, sr, t0, t1):
    hop = int(0.01 * sr)
    env = np.sqrt(np.convolve(y ** 2, np.ones(hop) / hop, mode="same"))[::hop]
    thr = max(env.max() * 10 ** (-40 / 20), 1e-4)
    on = env > thr
    s = int(max(t0 - 0.25, 0) / 0.01)
    while s < len(on) and not on[s]:
        s += 1
    e = min(int(t1 / 0.01), len(on) - 1)
    gap = 0
    while e + 1 < len(on):
        e += 1
        gap = 0 if on[e] else gap + 1
        if gap >= 12:
            e -= gap
            break
    return max(s * 0.01 - 0.04, 0), min(e * 0.01 + 0.10, len(y) / sr)


def align(disp, words):
    """Map each display word to (start, end) using Whisper words; interpolate unmatched."""
    dw = disp.split()
    fd = [(i, t) for i, w in enumerate(dw) for t in norm(w)]
    fw = [(j, t) for j, w in enumerate(words) for t in norm(w["w"])]
    sm = difflib.SequenceMatcher(a=[x for _, x in fd], b=[x for _, x in fw], autojunk=False)
    st, en = [None] * len(dw), [None] * len(dw)
    for blk in sm.get_matching_blocks():
        for q in range(blk.size):
            i, j = fd[blk.a + q][0], fw[blk.b + q][0]
            st[i] = words[j]["s"] if st[i] is None else min(st[i], words[j]["s"])
            en[i] = words[j]["e"] if en[i] is None else max(en[i], words[j]["e"])
    known = [i for i in range(len(dw)) if st[i] is not None]
    for i in range(len(dw)):
        if st[i] is None:
            p = max([j for j in known if j < i], default=None); n = min([j for j in known if j > i], default=None)
            a = en[p] if p is not None else (st[n] - 0.3 if n is not None else 0.0)
            b = st[n] if n is not None else a + 0.3
            st[i], en[i] = a, max(b, a + 0.05)
    return dw, st, en


def rubberband(y, tempo):
    if abs(tempo - 1) < 1e-3:
        return y
    tmp_in, tmp_out = os.path.join(HERE, "_rb_in.wav"), os.path.join(HERE, "_rb_out.wav")
    sf.write(tmp_in, y, SR, subtype="FLOAT")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp_in, "-af",
                    f"rubberband=tempo={tempo}:formant=preserved:pitchq=quality:window=standard:transients=mixed:detector=soft",
                    "-c:a", "pcm_f32le", tmp_out], check=True)
    out, _ = sf.read(tmp_out)
    return out


def build(d, ids=None):
    res = json.load(open(os.path.join(d, "asr.json"), encoding="utf-8"))
    ids = ids or [s["id"] for s in SCENES]
    timing = {}
    for sid in ids:
        voice = SC[sid]["speaker"]
        tempo = TEMPO_SCENE.get(sid, TEMPO[voice])
        chunks, words_out, offset = [], [], 0.0
        plist = parts(sid)
        for k, (disp, _) in enumerate(plist, 1):
            name = f"{sid}__p{k}"
            y, sr = sf.read(os.path.join(d, name + ".wav"))
            if y.ndim > 1:
                y = y.mean(1)
            words = res[name]["words"]
            dw, st, en = align(disp, words)
            # trim to the scripted speech (drops run-on babble after the last scripted word)
            a, b = speech_bounds(y, sr, st[0], en[-1])
            extra = [w for w in words if w["s"] > en[-1] - 0.02 and w["e"] - w["s"] > 0.03]
            if extra:   # run-on words after the script (drama-3 sometimes adds "thanks"): cut just before them
                b = min(b, max(extra[0]["s"] - 0.02, en[-1] + 0.05))
            seg = y[int(a * sr):int(b * sr)].copy()
            # cap long silences inside the take at PAUSE_CAP (an editor's pause tightening; the voice itself is untouched)
            cut_shift = []
            iv = librosa.effects.split(seg, top_db=40, frame_length=1024, hop_length=256)
            keep, cur = [], 0
            for (s0, e0), (s1, e1) in zip(iv[:-1], iv[1:]):
                if (s1 - e0) / sr > PAUSE_CAP:
                    cs, ce = e0 + int(PAUSE_CAP / 2 * sr), s1 - int(PAUSE_CAP / 2 * sr)
                    keep.append(seg[cur:cs]); cur = ce
                    cut_shift.append((cs / sr, (ce - cs) / sr))
            keep.append(seg[cur:])
            xf = int(0.005 * sr)
            for i in range(len(keep)):
                if len(keep[i]) > 2 * xf:
                    if i > 0: keep[i][:xf] *= np.linspace(0, 1, xf)
                    if i < len(keep) - 1: keep[i][-xf:] *= np.linspace(1, 0, xf)
            seg = np.concatenate(keep)
            def uncut(t):   # original take time (relative to a) -> time after pause capping
                out = t
                for at, ln in cut_shift:
                    if t >= at + ln: out -= ln
                    elif t > at: out -= (t - at)
                return out
            st = [a + uncut(x - a) for x in st]; en = [a + uncut(x - a) for x in en]
            # lengthen sentence pauses (before stretching, scaled by tempo)
            sent_end = [i for i, w in enumerate(dw) if re.search(r'[.?!:]"?$', w) and i < len(dw) - 1]
            want = SENT_PAUSE[voice] * tempo
            pieces, cursor, shift = [], 0, []
            for i in sent_end:
                gap_s, gap_e = en[i] - a, st[i + 1] - a
                if gap_e - gap_s < want:
                    mid = int(((gap_s + gap_e) / 2) * sr)
                    pieces.append(seg[cursor:mid]); pieces.append(np.zeros(int((want - (gap_e - gap_s)) * sr)))
                    shift.append((gap_s + (gap_e - gap_s) / 2, want - (gap_e - gap_s)))
                    cursor = mid
            pieces.append(seg[cursor:])
            seg = np.concatenate(pieces)
            def remap(t):
                t = t - a
                return t + sum(sh for at, sh in shift if t >= at)
            seg = rubberband(seg, tempo)
            fade = int(0.006 * sr)
            seg[:fade] *= np.linspace(0, 1, fade); seg[-fade:] *= np.linspace(1, 0, fade)
            for w, s0, e0 in zip(dw, st, en):
                words_out.append({"w": w, "s": round(offset + remap(s0) / tempo, 3), "e": round(offset + remap(e0) / tempo, 3)})
            chunks.append(seg)
            offset += len(seg) / SR
            if k < len(plist):
                chunks.append(np.zeros(int(PART_GAP * SR)))
                offset += PART_GAP
        out = np.concatenate(chunks)
        sf.write(os.path.join(d, f"scene_{sid}.wav"), out, SR, subtype="PCM_16")
        timing[sid] = {"dur": round(len(out) / SR, 3), "speaker": voice, "words": words_out}
        n = len(SC[sid]["text"].split())
        print(f"{sid:13s} {len(out) / SR:6.2f}s  {60 * n / (len(out) / SR):5.0f} wpm")
    old = {}
    tp = os.path.join(d, "timing.json")
    if os.path.exists(tp):
        old = json.load(open(tp, encoding="utf-8"))
    old.update(timing)
    json.dump(old, open(tp, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    tot = sum(v["dur"] for v in old.values())
    print(f"narration total {tot:.1f}s = {tot / 60:.2f} min (scene audio only)")


if __name__ == "__main__":
    cmd = sys.argv[1]
    sel = lambda s: s.split(",") if s else [x["id"] for x in SCENES]
    if cmd == "plan":
        for sid, k, dd, t in all_parts(sel(sys.argv[2] if len(sys.argv) > 2 else "")):
            print(f"{sid}__p{k} {len(t.encode()):3d}B  {t}")
    elif cmd == "gen":
        gen(sys.argv[2], sys.argv[3], sel(sys.argv[4] if len(sys.argv) > 4 else ""))
    elif cmd == "redo":
        names = set(sys.argv[4].split(","))
        gen(sys.argv[2], sys.argv[3], sorted({n.split("__")[0] for n in names}), names=names, force=True)
    elif cmd == "check":
        check(sys.argv[2], sel(sys.argv[3] if len(sys.argv) > 3 else ""))
    elif cmd == "build":
        build(sys.argv[2], sel(sys.argv[3]) if len(sys.argv) > 3 else None)

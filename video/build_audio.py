"""Final audio mix for the STS film: narration (scene wavs placed on the film timeline) + a procedural ambient score
+ event-synced SFX, with voice-keyed ducking (music >= 18 dB under speech; deeper during dense parts), then EBU R128
two-pass loudness normalization to -16 LUFS / -1 dBTP (RULES H).

Usage: python build_audio.py   -> film/out/mix.wav (48 kHz stereo) and mix_report.txt
"""
import json, os, re, subprocess
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.join(HERE, "film")
SR = 48000
TL = json.load(open(os.path.join(FILM, "out", "timeline.json")))
TIM = json.load(open(os.path.join(FILM, "src", "timing.json"), encoding="utf-8"))
SC = {s["id"]: s for s in TL["scenes"]}
TOTAL = TL["total"]
N = int(TOTAL * SR) + SR
rng = np.random.default_rng(20261129)


def norm(x):
    return re.sub(r"[^a-z0-9ü']", "", x.lower())


def cue(sid, phrase, nth=0):
    words = TIM[sid]["words"]; target = [norm(w) for w in phrase.split()]
    k = 0
    for i in range(len(words) - len(target) + 1):
        if all(norm(words[i + j]["w"]) == target[j] for j in range(len(target))):
            if k == nth:
                return SC[sid]["vo"] + words[i]["s"]
            k += 1
    raise KeyError(f"{sid}: {phrase}")


def load_mono(path, sr_out=SR):
    y, sr = sf.read(path)
    if y.ndim > 1: y = y.mean(1)
    if sr != sr_out:
        tmp = os.path.join(HERE, "_rs.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-ar", str(sr_out), "-ac", "1", tmp], check=True)
        y, _ = sf.read(tmp)
    return y.astype(np.float64)


# ---------------- narration ----------------
vo = np.zeros(N)
for s in TL["scenes"]:
    y = load_mono(os.path.join(HERE, "film", "public", "vo", f"scene_{s['id']}.wav"))
    a = int(s["vo"] * SR); vo[a:a + len(y)] += y[: max(0, N - a)]

# speech envelope (for ducking), 50 ms attack / 400 ms release
def movavg(x, k):
    c = np.cumsum(np.concatenate([[0.0], x]))
    out = (c[k:] - c[:-k]) / k
    pad = len(x) - len(out)
    return np.concatenate([np.full(pad // 2, out[0]), out, np.full(pad - pad // 2, out[-1])])


def envelope(x, att=0.05, rel=0.4):
    hop = SR // 100
    e = np.sqrt(np.maximum(movavg(x ** 2, hop), 0))
    out = np.zeros_like(e); a_c = np.exp(-1 / (att * SR)); r_c = np.exp(-1 / (rel * SR)); v = 0.0
    step = 48  # process decimated for speed
    dec = e[::step]; o = np.zeros_like(dec); a2, r2 = a_c ** step, r_c ** step
    for i, x_ in enumerate(dec):
        v = a2 * v + (1 - a2) * x_ if x_ > v else r2 * v + (1 - r2) * x_
        o[i] = v
    return np.interp(np.arange(len(e)), np.arange(len(dec)) * step, o)

speech = envelope(vo, att=0.05, rel=1.3)
speaking = np.clip(speech / (np.percentile(speech[speech > 1e-4], 50) * 0.5), 0, 1)

# ---------------- score: original, see score.py ----------------
from score import make_score
motif_times = [cue("title", "Sketch"), cue("insight", "Sketch the arrivals"), cue("results2", "STS plus R reaches") + 0.1, cue("conclusion", "Back in our library"), SC["thanks"]["vo"] + 0.3]
score_st = make_score(TL["acts"], TOTAL, motif_times)
if len(score_st) < N:
    score_st = np.pad(score_st, ((0, N - len(score_st)), (0, 0)))
score_st = score_st[:N]

# ---------------- SFX ----------------
sfx = np.zeros(N)
def place(x, at, gain):
    a = int(at * SR)
    if a < 0 or a >= N: return
    sfx[a:a + len(x)] += gain * x[: N - a]

def whoosh(d=0.9, f0=300, f1=2400):
    n = int(d * SR); t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    lo = sosfilt(butter(2, [f0, f0 * 3], "bandpass", fs=SR, output="sos"), noise)
    hi = sosfilt(butter(2, [f1 / 3, f1], "bandpass", fs=SR, output="sos"), noise)
    k = (t / d) ** 0.8
    out = lo * (1 - k) + hi * k
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    return out * env / (np.max(np.abs(out)) + 1e-9)

def thump(f=55, d=0.9):
    t = np.arange(int(d * SR)) / SR
    return np.sin(2 * np.pi * (f + 30 * np.exp(-t * 18)) * t) * np.exp(-t * 4.5)

def chime(f=880, d=1.6):
    t = np.arange(int(d * SR)) / SR
    return (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.01 * t) + 0.25 * np.sin(2 * np.pi * f * 3.02 * t)) * np.exp(-t * 3.2) / 1.75

def swish(d=0.35):
    n = int(d * SR); t = np.arange(n) / SR
    x = sosfilt(butter(2, [1800, 7000], "bandpass", fs=SR, output="sos"), rng.standard_normal(n))
    return x * np.sin(np.pi * t / d) ** 3 / (np.max(np.abs(x)) + 1e-9)

def riser(d=2.4):
    t = np.arange(int(d * SR)) / SR
    x = sosfilt(butter(2, 900, "highpass", fs=SR, output="sos"), rng.standard_normal(len(t))) * (t / d) ** 2
    tone = np.sin(2 * np.pi * (220 + 440 * (t / d) ** 2) * t) * (t / d) ** 2 * 0.3
    y = x / (np.max(np.abs(x)) + 1e-9) + tone
    return y / np.max(np.abs(y))

def tick(f=1500):
    t = np.arange(int(0.05 * SR)) / SR
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 90)

def pop(f=660, d=0.18):
    t = np.arange(int(d * SR)) / SR
    return (np.sin(2 * np.pi * f * t * (1 + 0.6 * np.exp(-t * 40))) * np.exp(-t * 26) + 0.4 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 40))

def flap(d=0.22):
    n = int(d * SR); t = np.arange(n) / SR
    x = sosfilt(butter(2, [700, 5000], "bandpass", fs=SR, output="sos"), rng.standard_normal(n))
    return x * np.exp(-t * 22) / (np.max(np.abs(x)) + 1e-9)

events = []
for act in TL["acts"][1:]:
    B = act["start"]
    events.append(("whoosh", B - 0.6, 0.15))     # sticky note flies at the camera
    events.append(("flap", B + 0.05, 0.10))      # ... and peels away
    if act["id"] in ("world", "survey", "idea", "build", "found"):
        events.append(("thump", B + 0.15, 0.16))  # chapter card
# Dr. Kumar's card slides in: a soft two-tone pop
for s_ in TL["scenes"]:
    if TIM[s_["id"]]["speaker"] == "priyanka":
        events.append(("pop", s_["vo"] - 0.32, 0.06)); events.append(("pophi", s_["vo"] - 0.24, 0.04))
# sticky notes landing on the new books (insight) and the callback (conclusion)
tl_ = cue("insight", "library terms")
for i in range(5):
    events.append(("popsm", tl_ + 0.1 + i * 0.27, 0.035))
# icon tiles popping in (goals, limitations, future)
for sid, ph in [("goals", "One keep"), ("goals", "Two spend"), ("goals", "Three test"), ("goals", "Four show"), ("limits", "simulator"), ("limits", "counts bytes"),
                ("future", "real"), ("future", "faster")]:
    try: events.append(("tick", cue(sid, ph) - 0.12, 0.10))
    except KeyError: pass
events += [
    ("thump", cue("title", "Sketch"), 0.35),
    ("thump", cue("insight", "Sketch the arrivals"), 0.32),
    ("riser", cue("results", "eleven of fourteen") - 2.4, 0.10),
    ("chime", cue("results2", "STS plus R reaches") + 0.2, 0.10),
    ("chime", cue("results", "eleven of fourteen"), 0.12),
    ("chime", cue("example", "Recent recall") + 0.2, 0.12),
    ("chime", cue("cost", "recommend"), 0.10),
    ("tick", cue("sketch", "fifty bytes"), 0.12),
]
for p in ["survey_1", "survey_2", "survey_3", "survey_4", "survey_5"]:
    events.append(("swish", SC[p]["start"] - 0.4, 0.10))
gen = {"whoosh": whoosh, "thump": thump, "chime": chime, "swish": swish, "riser": riser, "tick": tick, "flap": flap,
       "pop": lambda: pop(520), "pophi": lambda: pop(780, 0.14), "popsm": lambda: pop(900, 0.12)}
for name, at, g in events:
    place(gen[name](), at, g)

# ---------------- mix ----------------
def db(x): return 10 ** (x / 20)
# music: -21 dB re VO RMS when quiet, ducked 18 dB further under speech; extra -6 dB in dense scenes
vo_rms = np.sqrt(np.mean(vo[np.abs(vo) > 1e-4] ** 2))
dense = np.zeros(N)
for sid in ["sketch", "architecture", "example", "results", "cost", "stale", "bytes"]:
    s = SC[sid]; dense[int(s["vo"] * SR):int((s["vo"] + s["dur"]) * SR)] = 1
dense = movavg(dense, SR)
# calibrate: music sits 21 dB under speech while speaking, 11 dB under in pauses, 3 dB deeper in dense scenes
mus_mono = score_st.mean(1)
spk = speaking > 0.6
mus_rms_spk = np.sqrt(np.mean(mus_mono[spk] ** 2)) + 1e-9
base = vo_rms / mus_rms_spk * db(-11)
music_gain = base * (1 - speaking * (1 - db(-10))) * (1 - dense * (1 - db(-3)))
fade = np.minimum(1, np.arange(N) / (1.5 * SR)) * np.minimum(1, (N - np.arange(N)) / (4.0 * SR))
# second-stage ducker: wherever speech is present, hold music >= 19.5 dB under the local speech level (1 s windows)
pre = 0.5 * (score_st[:, 0] + score_st[:, 1]) * music_gain * fade
win = SR
sp_lvl = np.sqrt(np.maximum(movavg(vo ** 2, win), 1e-12))
mu_lvl = np.sqrt(np.maximum(movavg(pre ** 2, win), 1e-12))
limit = sp_lvl * db(-18.5)
active = movavg((np.abs(vo) > vo_rms * 0.05).astype(float), win) > 0.15
corr = np.where(active & (mu_lvl > limit), limit / mu_lvl, 1.0)
corr = movavg(corr, SR // 4)            # smooth gain changes (no pumping clicks)
music_gain = music_gain * corr
# research: 1-2 s of near-silence before a big reveal, then the line lands on the sketch motif (Fong / Harris)
tt = np.arange(N) / SR
for rv in [cue("insight", "Sketch the arrivals"), cue("results2", "STS plus R reaches")]:
    dip = np.clip((tt - (rv - 1.5)) / 0.5, 0, 1) * (1 - np.clip((tt - rv) / 0.35, 0, 1))
    music_gain = music_gain * (1 - 0.92 * dip)
mL = score_st[:, 0] * music_gain * fade
mR = score_st[:, 1] * music_gain * fade
music = 0.5 * (mL + mR)
sfx_g = vo_rms * 2.6
L = vo + mL + 0.95 * sfx * sfx_g
R = vo + mR + 0.95 * np.roll(sfx, int(0.007 * SR)) * sfx_g
raw = os.path.join(FILM, "out", "mix_raw.wav")
sf.write(raw, np.stack([L, R], 1).astype(np.float32), SR, subtype="FLOAT")

# music-vs-speech check (RULES H2): 3 s windows where speech is active
win = 3 * SR
ratios = []
for i in range(0, N - win, win):
    v = vo[i:i + win]; m = music[i:i + win]
    vr, mr = np.sqrt(np.mean(v ** 2)), np.sqrt(np.mean(m ** 2))
    if np.mean(np.abs(v) > vo_rms * 0.05) > 0.5 and vr > 0.3 * vo_rms and mr > 0:
        ratios.append(20 * np.log10(vr / mr))
r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", raw, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                   capture_output=True, text=True)
m = json.loads(r.stderr[r.stderr.rindex("{"):r.stderr.rindex("}") + 1])
ln = (f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
      f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
out = os.path.join(FILM, "out", "mix.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", ln, "-ar", str(SR), "-c:a", "pcm_s16le", out], check=True)
rep = (f"duration {TOTAL:.2f}s\nspeech-over-music (3 s windows while speaking): min {min(ratios):.1f} dB, median {np.median(ratios):.1f} dB\n"
       f"SFX events: {len(events)}\n")
open(os.path.join(FILM, "out", "mix_report.txt"), "w").write(rep)
print(rep)

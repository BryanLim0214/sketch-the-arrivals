"""Captions for the STS film from the real word timings (RULES I): WebVTT + SRT + ASS (burn-in, reserved zone).
Cues: <=2 lines, <=42 chars/line, <=16 words, <=20 chars/s target, 1-7 s; speaker label for the cameo voice."""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "film", "out")
TL = json.load(open(os.path.join(OUT, "timeline.json")))
TIM = json.load(open(os.path.join(HERE, "film", "src", "timing.json"), encoding="utf-8"))
SC = {s["id"]: s for s in TL["scenes"]}

FORMS = [  # numerals the way the slides show them (longest first)
    ("twenty-eight point six percent", "28.6%"), ("twenty-four point six", "24.6"), ("fifty-three point two", "53.2"),
    ("three hundred eighty-four", "384"), ("four hundred ninety-one", "491"), ("four hundred ninety-two", "492"),
    ("one point seven two", "1.72"), ("seven point three", "7.3"), ("six point four", "6.4"),
    ("twenty-five-kilobyte", "25-kilobyte"), ("twenty-five kilobytes", "25 kilobytes"), ("twenty-five percent", "25%"),
    ("ninety-eight percent", "98%"), ("ninety percent", "90%"), ("zero percent", "0%"), ("two and a half", "2.5"),
    ("twenty twenty-three", "2023"), ("twenty twenty-four", "2024"), ("twenty twenty-five", "2025"),
    ("twenty thousand", "20,000"), ("eight hundred", "800"), ("two hundred", "200"), ("a hundred times", "100 times"),
    ("forty-eight", "48"), ("forty-five-minute", "45-minute"), ("fifty-byte", "50-byte"), ("fifty bytes", "50 bytes"), ("two-byte", "2-byte"),
    ("thirty-two", "32"), ("seventeen", "17"), ("thirty-one", "31"), ("thirty", "30"), ("nineteen", "19"), ("fourteen", "14"), ("thirteen", "13"),
    ("twelve", "12"), ("eleven", "11"), ("twenty-nine", "29"),
]

def fmt(text):
    for a, b in FORMS:
        text = re.sub(r"\b" + re.escape(a) + r"\b", b, text)
        text = re.sub(r"\b" + re.escape(a.capitalize()) + r"\b", b, text)
    return text

MAXL, MAXC, MAXW, MAXD = 42, 84, 16, 6.5
BREAK = {"and", "but", "so", "or", "which", "while", "if", "then", "with", "from", "to", "because", "by", "at", "on", "for"}

def two_lines(txt):
    if len(txt) <= MAXL:
        return txt
    w = txt.split(); best, sc = None, 1e9
    for i in range(1, len(w)):
        a, b = " ".join(w[:i]), " ".join(w[i:])
        if len(a) > MAXL or len(b) > MAXL:
            continue
        s = abs(len(a) - len(b)) + (0 if re.search(r"[,:;]$", w[i - 1]) else (6 if w[i].lower() in BREAK else 18))
        if s < sc: best, sc = a + "\n" + b, s
    return best

def fits(ws):
    txt = fmt(" ".join(x["w"] for x in ws))
    return len(txt) <= MAXC and len(ws) <= MAXW and ws[-1]["e"] - ws[0]["s"] <= MAXD and two_lines(txt) is not None

def split(ws):
    if fits(ws) or len(ws) == 1:
        return [ws]
    best, sc = None, 1e9
    for i in range(1, len(ws)):
        l, r = fmt(" ".join(x["w"] for x in ws[:i])), fmt(" ".join(x["w"] for x in ws[i:]))
        s = abs(len(l) - len(r)) + (0 if re.search(r"[,:;]$", ws[i - 1]["w"]) else (25 if ws[i]["w"].lower() in BREAK else 60))
        if s < sc: best, sc = i, s
    return split(ws[:best]) + split(ws[best:])

cues = []
for s in TL["scenes"]:
    words = [dict(w, s=max(0.0, w["s"]) + s["vo"], e=max(0.05, w["e"]) + s["vo"]) for w in TIM[s["id"]]["words"]]
    sent, groups = [], []
    for w in words:
        sent.append(w)
        if re.search(r'[.?!]"?$', w["w"]):
            groups += split(sent); sent = []
    if sent: groups += split(sent)
    who = "Dr. Kumar: " if TIM[s["id"]]["speaker"] == "priyanka" else ""
    for g in groups:
        txt = fmt(" ".join(x["w"] for x in g))
        if who and g is groups[0]:
            txt = who + txt
        lines = two_lines(txt) or txt
        cues.append({"s": max(0, g[0]["s"] - 0.05), "e": g[-1]["e"] + 0.25, "t": lines})
for i in range(len(cues)):
    if i + 1 < len(cues):
        cues[i]["e"] = min(cues[i]["e"], cues[i + 1]["s"] - 0.04)
    if cues[i]["e"] - cues[i]["s"] < 1.0:
        nxt = cues[i + 1]["s"] - 0.04 if i + 1 < len(cues) else TL["total"]
        cues[i]["e"] = min(cues[i]["s"] + 1.0, nxt)

def ts(x, sep="."):
    ms = int(round(x * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s_, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s_:02d}{sep}{ms:03d}"

with open(os.path.join(OUT, "captions.vtt"), "w", encoding="utf-8") as f:
    f.write("WEBVTT\n\n")
    for i, c in enumerate(cues, 1):
        f.write(f"{i}\n{ts(c['s'])} --> {ts(c['e'])}\n{c['t']}\n\n")
with open(os.path.join(OUT, "captions.srt"), "w", encoding="utf-8") as f:
    for i, c in enumerate(cues, 1):
        f.write(f"{i}\n{ts(c['s'], ',')} --> {ts(c['e'], ',')}\n{c['t']}\n\n")
# ASS: left-aligned in the reserved zone (x 192-1728, y 840-972) on an opaque backplate, Mona Sans
with open(os.path.join(OUT, "captions.ass"), "w", encoding="utf-8") as f:
    f.write("[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\nWrapStyle: 2\nScaledBorderAndShadow: yes\n\n"
            "[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, "
            "ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
            "Style: Cap,Mona Sans,46,&H00F2F4F7,&H00F2F4F7,&H2A0E0B0A,&H2A0E0B0A,0,0,0,0,100,100,0,0,3,14,0,1,206,206,118,1\n\n"
            "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n")
    for c in cues:
        a, b = ts(c["s"])[1:-1], ts(c["e"])[1:-1]
        f.write(f"Dialogue: 0,{a},{b},Cap,,0,0,0,,{c['t'].replace(chr(10), '\\N')}\n")
lens = [len(l) for c in cues for l in c["t"].splitlines()]
durs = [c["e"] - c["s"] for c in cues]
cps = [len(c["t"].replace("\n", "")) / max(0.1, c["e"] - c["s"]) for c in cues]
print(f"{len(cues)} cues · longest line {max(lens)} · dur {min(durs):.2f}-{max(durs):.2f}s · max cps {max(cps):.1f} · cues >20 cps: {sum(x > 20 for x in cps)}")

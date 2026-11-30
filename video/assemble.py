"""Assemble and verify the final STS film (RULES H, I, J).
1) join act renders  2) mux the -16 LUFS mix  3) burn captions copy  4) checks: runtime, loudness, static spans,
black frames, ASR word match vs script.  Usage: python assemble.py"""
import json, os, re, subprocess, difflib, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "film", "out")
FIN = os.path.join(OUT, "final")
DELIV = os.path.join(HERE, "deliverables")
os.makedirs(DELIV, exist_ok=True)
ACTS = ["miss", "world", "survey", "idea", "build", "found", "close"]
TL = json.load(open(os.path.join(OUT, "timeline.json")))

def run(cmd, cwd=None):
    return subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)

with open(os.path.join(FIN, "list.txt"), "w") as f:
    for a in ACTS:
        f.write(f"file 'act_{a}.mp4'\n")
r = run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", "list.txt", "-c", "copy", "video.mp4"], cwd=FIN)
assert r.returncode == 0, r.stderr
clean = os.path.join(DELIV, "STS_final_project_video.mp4")
r = run(["ffmpeg", "-y", "-v", "error", "-i", os.path.join(FIN, "video.mp4"), "-i", os.path.join(OUT, "mix.wav"),
         "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart",
         "-metadata", "title=Sketch the Arrivals, Not the Shards — Panhapiseth Lim (UTPB) final project", clean])
assert r.returncode == 0, r.stderr
for ext in ["vtt", "srt"]:
    with open(os.path.join(OUT, f"captions.{ext}"), encoding="utf-8") as src, open(os.path.join(DELIV, f"STS_final_project_video.{ext}"), "w", encoding="utf-8") as dst:
        dst.write(src.read())
# burned-in captions (Mona Sans from the film's font folder)
fonts = os.path.join(HERE, "film", "public", "fonts")
import shutil
shutil.copy(os.path.join(OUT, "captions.ass"), os.path.join(FIN, "captions.ass"))
shutil.copytree(fonts, os.path.join(FIN, "fonts"), dirs_exist_ok=True)
capd = os.path.join(DELIV, "STS_final_project_video_captioned.mp4")
r = run(["ffmpeg", "-y", "-v", "error", "-i", clean, "-vf", "ass=captions.ass:fontsdir=fonts", "-c:v", "libx264", "-preset", "medium", "-crf", "17",
         "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", capd], cwd=FIN)
assert r.returncode == 0, r.stderr

report = []
dur = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", clean]).stdout)
report.append(f"runtime {dur:.2f}s ({int(dur // 60)}:{dur % 60:05.2f}) — rule 600–900 s (user allows up to 15 min): {'PASS' if 600 <= dur <= 900 else 'FAIL'}")
e = run(["ffmpeg", "-hide_banner", "-nostats", "-i", clean, "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr
I = re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1]; P = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", e)[-1]
report.append(f"loudness {I} LUFS, true peak {P} dBFS — rule -16±1 / ≤-1: {'PASS' if abs(float(I) + 16) <= 1 and float(P) <= -1 else 'FAIL'}")
fz = run(["ffmpeg", "-hide_banner", "-nostats", "-i", clean, "-vf", "freezedetect=n=0.002:d=8", "-map", "0:v", "-f", "null", "-"]).stderr
fr = re.findall(r"freeze_duration: ([\d.]+)", fz)
report.append(f"static spans > 8 s: {len(fr)} {fr[:5]}")
bk = run(["ffmpeg", "-hide_banner", "-nostats", "-i", clean, "-vf", "blackdetect=d=0.1:pix_th=0.05", "-map", "0:v", "-f", "null", "-"]).stderr
bl = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", bk)
report.append(f"black runs > 0.1 s: {len(bl)} {bl[:6]}")
# ASR on the final mix vs the script
sys.path.insert(0, HERE)
from narrate2 import norm
from script import SCENES
import whisper, torch
m = whisper.load_model("medium.en", device="cuda" if torch.cuda.is_available() else "cpu")
res = m.transcribe(clean, language="en", temperature=0.0, condition_on_previous_text=True,
                   initial_prompt="Panhapiseth Lim, Priyanka Kumar, MS MARCO, Sentence-Transformers, SPFresh, DeDrift, Gottesbüren, LIRA, RaBitQ, Big-ANN, STS plus R, STS plus A, Faiss, HNSW")
a = norm(" ".join(s["text"] for s in SCENES)); b = norm(res["text"])
sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
errs = sum(max(i2 - i1, j2 - j1) for op, i1, i2, j1, j2 in sm.get_opcodes() if op != "equal")
diffs = [(" ".join(a[i1:i2]), " ".join(b[j1:j2])) for op, i1, i2, j1, j2 in sm.get_opcodes() if op != "equal"]
report.append(f"ASR word error vs script: {100 * errs / len(a):.1f}% ({errs}/{len(a)})")
report.append("ASR differences: " + "; ".join(f"'{x}'->'{y}'" for x, y in diffs[:40]))
txt = "\n".join(report)
open(os.path.join(DELIV, "QA_report.txt"), "w", encoding="utf-8").write(txt)
print(txt)

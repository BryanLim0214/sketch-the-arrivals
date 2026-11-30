"""Write film/src/data/script_text.json (scene id -> text) and wave.json (Kumar scenes -> 30 fps voice envelope 0..1)."""
import importlib.util, json, os
import numpy as np, soundfile as sf
V = r"E:\DistributedDatabaseProject\video"
spec = importlib.util.spec_from_file_location("s", os.path.join(V, "script.py")); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
json.dump({d["id"]: d["text"] for d in m.SCENES}, open(os.path.join(V, "film", "src", "data", "script_text.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
wave = {}
for d in m.SCENES:
    if d["speaker"] != "priyanka": continue
    p = os.path.join(V, "film", "public", "vo", f"scene_{d['id']}.wav")
    if not os.path.exists(p): continue
    y, sr = sf.read(p); y = y.mean(1) if y.ndim > 1 else y
    hop = sr // 30
    env = np.array([np.sqrt(np.mean(y[i:i + hop] ** 2)) for i in range(0, len(y), hop)])
    env = np.clip(env / (np.percentile(env, 95) + 1e-9), 0, 1)
    wave[d["id"]] = [round(float(x), 3) for x in env]
json.dump(wave, open(os.path.join(V, "film", "src", "data", "wave.json"), "w"), indent=0)
print("text scenes:", len(m.SCENES), "| wave:", sorted(wave))

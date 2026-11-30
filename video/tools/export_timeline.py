"""Mirror film/src/timeline.ts in Python and write film/out/timeline.json (used by build_audio, captions, assemble)."""
import json, re, os
FILM = r"E:\DistributedDatabaseProject\video\film"
ts = open(os.path.join(FILM, "src", "timeline.ts"), encoding="utf-8").read()
timing = json.load(open(os.path.join(FILM, "src", "timing.json"), encoding="utf-8"))
order = re.findall(r'\["(\w+)", "(\w+)", ([\d.]+)\]', ts[ts.index("const ORDER"):ts.index("export const LEAD_IN")])
lead = float(re.search(r"LEAD_IN = ([\d.]+)", ts).group(1))
outro = float(re.search(r"OUTRO = ([\d.]+)", ts).group(1))
fac = float(re.search(r"pause \* ([\d.]+)", ts).group(1))
t, scenes = lead, []
for sid, act, pause in order:
    dur = timing[sid]["dur"]
    scenes.append({"id": sid, "act": act, "start": t, "vo": t, "dur": dur, "end": t + dur + float(pause) * fac})
    t = scenes[-1]["end"]
total = t + outro
ids = ["miss", "world", "survey", "idea", "build", "found", "close"]
acts = []
for k, a in enumerate(ids):
    sc = [s for s in scenes if s["act"] == a]
    start = 0 if k == 0 else sc[0]["start"]
    end = total if k == len(ids) - 1 else [s for s in scenes if s["act"] == ids[k + 1]][0]["start"]
    acts.append({"id": a, "start": start, "end": end})
json.dump({"scenes": scenes, "acts": acts, "total": total}, open(os.path.join(FILM, "out", "timeline.json"), "w"), indent=1)
print(f"total {total:.2f}s = {total // 60:.0f}:{total % 60:04.1f}; scenes {len(scenes)}")
for a in acts:
    print(f"  {a['id']:7s} {a['start']:7.2f} -> {a['end']:7.2f}")

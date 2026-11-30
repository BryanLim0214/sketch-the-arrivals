"""Static check: every cue("scene", "phrase", n) and helper call (const c = (p, n=0) => cue("scene", p, n); c("phrase"))
in the act files must resolve against film/src/timing.json. Prints each unresolved cue with file:line."""
import json, re, glob, os
FILM = r"E:\DistributedDatabaseProject\video\film"
T = json.load(open(os.path.join(FILM, "src", "timing.json"), encoding="utf-8"))
norm = lambda x: re.sub(r"[^a-z0-9ü']", "", x.lower())

def has(scene, phrase, nth=0):
    if scene not in T:
        return False
    w = [norm(x["w"]) for x in T[scene]["words"]]
    tg = [norm(x) for x in phrase.split() if norm(x)]
    k = 0
    for i in range(len(w) - len(tg) + 1):
        if w[i:i + len(tg)] == tg:
            if k == nth: return True
            k += 1
    return False

bad, n = [], 0
files = glob.glob(os.path.join(FILM, "src", "acts", "*.tsx")) + [os.path.join(FILM, "src", f) for f in ("chapter.tsx", "cohost.tsx")]
for f in files:
    helpers = {}
    for ln, line in enumerate(open(f, encoding="utf-8"), 1):
        for name, scene in re.findall(r'(\w+)\s*=\s*\(p: string, n = 0\)\s*=>\s*cue\("(\w+)", p, n\)', line):
            helpers[name] = scene
        for scene, phrase, nth in re.findall(r'\bcue\("(\w+)",\s*"([^"]+)"(?:,\s*(\d+))?\)', line):
            n += 1
            if not has(scene, phrase, int(nth or 0)): bad.append((os.path.basename(f), ln, scene, phrase))
        for name, phrase, nth in re.findall(r'\b(\w+)\("([^"]+)"(?:,\s*(\d+))?\)', line):
            if name in helpers and name != "cue":
                n += 1
                if not has(helpers[name], phrase, int(nth or 0)): bad.append((os.path.basename(f), ln, helpers[name], phrase))
print(f"checked {n} cues")
for b in bad:
    print("UNRESOLVED", b)
print("ALL OK" if not bad else f"{len(bad)} unresolved")

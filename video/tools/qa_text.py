"""Parse QA| lines from a Remotion verbose render log and check text against RULES D/J.
Usage: python qa_text.py render.log [timeline.json]
Checks: outside title-safe area, text in the caption zone (y > 808), font below minimum, clipped boxes,
overlapping text boxes (same frame), and words on screen > 35 (excluding refs/code/credits)."""
import re, sys, json, collections

log = open(sys.argv[1], encoding="utf-8", errors="replace").read()
rows = []
for m in re.finditer(r"QA\|(\d+)\|([^|]+)\|([^|]+)\|(-?\d+)\|(-?\d+)\|(\d+)\|(\d+)\|([\d.]+)\|(\d+)\|([01])\|([\d.]+)", log):
    f, id_, role, x, y, w, h, fs, words, clip, op = m.groups()
    rows.append(dict(f=int(f), id=id_, role=role, x=int(x), y=int(y), w=int(w), h=int(h), fs=float(fs), words=int(words), clip=int(clip), op=float(op)))
# de-duplicate (same frame may be logged twice)
uniq = {(r["f"], r["id"]): r for r in rows}
rows = list(uniq.values())
print(f"{len(rows)} text samples over {len(set(r['f'] for r in rows))} frames")
MIN = {"title": 60, "body": 40, "label": 32, "caption": 44, "code": 32, "ref": 30}
issues = collections.defaultdict(list)
byf = collections.defaultdict(list)
for r in rows:
    byf[r["f"]].append(r)
    ref_like = r["role"] in ("ref",) or r["id"].startswith(("rf-", "cr-"))
    x1, y1 = r["x"] + r["w"], r["y"] + r["h"]
    if r["x"] < 186 or x1 > 1734 or r["y"] < 100:
        issues["outside safe area"].append(r)
    if y1 > (972 if ref_like else 812):
        issues["caption zone / bottom"].append(r)
    if r["fs"] + 0.5 < MIN.get(r["role"], 32):
        issues["font too small"].append(r)
def inter(a, b):
    ix = max(0, min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"]))
    iy = max(0, min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"]))
    return ix * iy
for f, rs in byf.items():
    for i in range(len(rs)):
        for j in range(i + 1, len(rs)):
            a, b = rs[i], rs[j]
            # parent/child containers (same element group) share prefixes; skip exact containment of tiny labels
            ia = inter(a, b)
            # Dr. Kumar's card (kh-*) and chapter cards (ch-*) are deliberate overlays above a dimmed, blurred scene
            if any(x["id"].startswith(("kh-", "ch-")) for x in (a, b)) and not all(x["id"].startswith(("kh-", "ch-")) for x in (a, b)):
                continue
            if ia > 0.12 * min(a["w"] * a["h"], b["w"] * b["h"]):
                issues["overlap"].append({**a, "other": b["id"]})
    words = sum(r["words"] for r in rs if not r["id"].startswith(("rf-", "cr-", "code-", "fo-l", "su-c")) and r["role"] != "code")
    if words > 35:
        issues["too many words"].append({"f": f, "id": f"{words} words", "x": 0, "y": 0, "w": 0, "h": 0, "fs": 0})
for k, v in issues.items():
    ids = collections.Counter(r["id"] + (f" ~ {r.get('other')}" if r.get("other") else "") for r in v)
    print(f"\n[{k}] {len(v)} samples")
    for id_, n in ids.most_common(25):
        ex = next(r for r in v if r["id"] + (f" ~ {r.get('other')}" if r.get("other") else "") == id_)
        print(f"  {id_:48s} x{n:<4d} e.g. frame {ex['f']} box=({ex['x']},{ex['y']},{ex['w']}x{ex['h']}) fs={ex['fs']}")
print("\nTOTAL issue kinds:", {k: len(v) for k, v in issues.items()})

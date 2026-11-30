"""List RNum macros used in paper_v3 sections but not defined in generated/numbers.tex."""
import glob
import re
import sys
from pathlib import Path

here = Path(__file__).resolve().parents[1]
used = {}
for f in sorted(glob.glob(str(here / "sections" / "*.tex"))) + [str(here / "main.tex")]:
    for name in re.findall(r"\\(RNum[A-Za-z]+)", Path(f).read_text(encoding="utf-8")):
        used.setdefault(name, Path(f).name)
defined = set(re.findall(r"newcommand\{\\(RNum[A-Za-z]+)\}", (here / "generated" / "numbers.tex").read_text(encoding="utf-8")))
missing = sorted(set(used) - defined)
for m in missing:
    print(m, used[m])
sys.exit(1 if missing else 0)

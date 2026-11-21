"""Run a YAML experiment as many independent single-process jobs (no multiprocessing.Pool).

The stock runner's mp.Pool left most workers idle on Windows for new-topic tasks. This driver
splits a config into one sub-config per (policy, stream, seed) — budgets and query rates stay in
the sub-config — and runs each with `dvs.run --workers 1` in its own process. Ground-truth caches
are built first, one job per (stream, seed), so jobs never race on a cache file. Jobs whose run
directories already hold summary.json for every budget/Q are skipped, so the driver can resume.

Every sub-config keeps the parent's `experiment` name, so outputs land in one folder exactly as
with `dvs.run`. Usage:
    python scripts/run_parallel.py configs/X.yaml [--jobs 16]
"""

from __future__ import annotations

import argparse
import copy
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import yaml

REPO = Path(__file__).resolve().parent.parent


def as_list(v):
    return list(v) if isinstance(v, (list, tuple)) else [v]


def run_dir_names(cfg, policy, stream, seed):
    placement = cfg.get("placement_mode", "nearest_initial")
    names = []
    for s in as_list(cfg.get("num_shards", 32)):
        for m in as_list(cfg.get("m", 2)):
            for b in as_list(cfg.get("budget_summaries", 4)):
                for q in as_list(cfg.get("queries_per_epoch", 200)):
                    names.append(
                        f"{policy}_S{s}_m{m}_B{b}_Q{q}_{stream}_{placement}_W{cfg.get('recent_window_w', 2)}_"
                        f"{cfg.get('sharding_mode', 'kmeans')}_bursts{int(bool(cfg.get('bursts', False)))}_"
                        f"setup{int(bool(cfg.get('charge_setup_to_budget', False)))}_starvation_cap_arith_seed{seed}"
                    )
    return names


def job_done(cfg, policy, stream, seed) -> bool:
    exp_dir = REPO / "results" / cfg["experiment"]
    return all((exp_dir / n / "summary.json").exists() for n in run_dir_names(cfg, policy, stream, seed))


def launch(sub_cfg: dict, tmpdir: Path, tag: str) -> tuple[str, int, str]:
    path = tmpdir / f"{tag}.yaml"
    path.write_text(yaml.safe_dump(sub_cfg, sort_keys=False), encoding="utf-8")
    log = REPO / "results" / "_parallel_logs" / f"{sub_cfg['experiment'].replace('/', '_')}__{tag}.log"
    log.parent.mkdir(parents=True, exist_ok=True)
    with log.open("w", encoding="utf-8") as fh:
        rc = subprocess.call(
            [sys.executable, "-m", "dvs.run", "--config", str(path), "--workers", "1"],
            cwd=str(REPO),
            stdout=fh,
            stderr=subprocess.STDOUT,
        )
    return tag, rc, str(log)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("config")
    ap.add_argument("--jobs", type=int, default=16)
    args = ap.parse_args()
    cfg = yaml.safe_load(Path(args.config).read_text(encoding="utf-8"))
    cfg["num_workers"] = 1
    streams = as_list(cfg.get("stream_modes", [cfg.get("stream_mode", "steady")]))
    seeds = as_list(cfg.get("seeds", [42]))
    policies = as_list(cfg["policies"])

    jobs = [(p, st, sd) for p in policies for st in streams for sd in seeds if not job_done(cfg, p, st, sd)]
    print(f"{len(jobs)} jobs to run ({len(policies) * len(streams) * len(seeds)} total)", flush=True)
    if not jobs:
        return

    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        # Phase 1: one job per (stream, seed) builds the ground-truth caches (first policy of the job list).
        first = {}
        for p, st, sd in jobs:
            first.setdefault((st, sd), (p, st, sd))
        phase1 = list(first.values())
        phase2 = [j for j in jobs if j not in phase1]
        failures = []
        for phase in (phase1, phase2):
            with ThreadPoolExecutor(max_workers=args.jobs) as ex:
                futs = []
                for p, st, sd in phase:
                    sub = copy.deepcopy(cfg)
                    sub["policies"] = [p]
                    sub["stream_modes"] = [st]
                    sub["seeds"] = [sd]
                    futs.append(ex.submit(launch, sub, tmp, f"{p}__{st}__{sd}"))
                for i, f in enumerate(as_completed(futs), 1):
                    tag, rc, log = f.result()
                    status = "ok" if rc == 0 else f"FAILED rc={rc} log={log}"
                    if rc != 0:
                        failures.append(tag)
                    print(f"[{i}/{len(futs)}] {tag}: {status}", flush=True)
        print(f"done; failures: {failures}", flush=True)


if __name__ == "__main__":
    main()

"""Record one real STS run with per-query routing detail, without changing the simulator.

Runs repo-v3's simulator in-process (one condition) and wraps three functions:
  EvidenceController.record_query -> tau (10th-best merged score) per query
  EvidenceController.decide       -> margins per unsearched shard, chosen extra shards, theta
  run.evaluate_epoch_queries      -> returned ids, searched-shard mask, true top-10 (ids, arrival epochs, shards)
Writes trace.npz + trace_meta.json to the output dir.

Usage (repo venv):  python trace_query.py <out_dir> [policy] [placement] [stream] [B] [seed]
"""
import json, sys, tempfile
from pathlib import Path
import numpy as np

REPO = Path(r"E:\DistributedDatabaseProject\repo-v3")
sys.path.insert(0, str(REPO))
import yaml
import dvs.evidence as ev
import dvs.run as run

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
policy = sys.argv[2] if len(sys.argv) > 2 else "sketch_search_f25"
placement = sys.argv[3] if len(sys.argv) > 3 else "time_segment_g"
stream = sys.argv[4] if len(sys.argv) > 4 else "new_topic"
B = int(sys.argv[5]) if len(sys.argv) > 5 else 4
seed = int(sys.argv[6]) if len(sys.argv) > 6 else 42

state = {"epoch": -1, "q": 0}
rec = {"tau": [], "decide": [], "epochs": []}

_orig_record, _orig_decide, _orig_eval = ev.EvidenceController.record_query, ev.EvidenceController.decide, run.evaluate_epoch_queries


def record_query(self, q_vec, tau, mth, topm_row):
    rec["tau"].append((state["epoch"], len(rec["tau"]), float(tau), float(mth), [int(x) for x in topm_row]))
    return _orig_record(self, q_vec, tau, mth, topm_row)


def decide(self, q_idx, margins_row, searched_row):
    used0, theta, allowed = int(self.used), float(self.theta), int(self.allowed)
    chosen = _orig_decide(self, q_idx, margins_row, searched_row)
    rec["decide"].append({"q": int(q_idx), "margins": np.asarray(margins_row, dtype=np.float32).copy(),
                          "searched": np.asarray(searched_row, dtype=bool).copy(), "chosen": [int(c) for c in chosen],
                          "theta": theta, "allowed": allowed, "used_before": used0})
    return chosen


def evaluate(epoch, returned_ids_list, searched_shards_mask, gt_ids, gt_epochs, gt_shards, *a, **k):
    rec["epochs"].append({"epoch": int(epoch), "returned": np.stack([np.asarray(r, dtype=np.int64)[:10] for r in returned_ids_list]),
                          "searched": np.asarray(searched_shards_mask, dtype=bool).copy(),
                          "gt_ids": np.asarray(gt_ids).copy(), "gt_epochs": np.asarray(gt_epochs).copy(),
                          "gt_shards": np.asarray(gt_shards).copy(), "n_decide": len(rec["decide"]), "n_tau": len(rec["tau"])})
    state["epoch"] = int(epoch) + 1
    return _orig_eval(epoch, returned_ids_list, searched_shards_mask, gt_ids, gt_epochs, gt_shards, *a, **k)


_orig_sched = run.build_epoch_schedule
def build_epoch_schedule(*a, **k):
    sched = _orig_sched(*a, **k)
    rec["query_ids"] = [[int(x) for x in b.test_query_ids] for b in sched]
    rec["insert_ids"] = [[int(x) for x in b.insert_ids] for b in sched]
    return sched
run.build_epoch_schedule = build_epoch_schedule
ev.EvidenceController.record_query = record_query
ev.EvidenceController.decide = decide
run.evaluate_epoch_queries = evaluate

cfg = yaml.safe_load(open(REPO / "configs" / "main_v3_M3.yaml"))
cfg.update({"experiment": "video_trace", "seeds": [seed], "policies": [policy], "stream_modes": [stream],
            "budget_summaries": [B], "placement_mode": placement})
if placement != "time_segment_g":
    cfg.pop("active_segments", None)
tmp = Path(tempfile.mkdtemp()) / "trace.yaml"
yaml.safe_dump(cfg, open(tmp, "w"))
res = run.run_from_config(tmp, repo_root=REPO, results_root=out / "results", num_workers=1)

# flatten
E = rec["epochs"]
np.savez_compressed(out / "trace.npz",
                    returned=np.stack([e["returned"] for e in E]), searched=np.stack([e["searched"] for e in E]),
                    gt_ids=np.stack([e["gt_ids"] for e in E]), gt_epochs=np.stack([e["gt_epochs"] for e in E]),
                    gt_shards=np.stack([e["gt_shards"] for e in E]),
                    margins=np.stack([d["margins"] for d in rec["decide"]]) if rec["decide"] else np.zeros((0, 32)),
                    dec_searched=np.stack([d["searched"] for d in rec["decide"]]) if rec["decide"] else np.zeros((0, 32), bool))
meta = {"policy": policy, "placement": placement, "stream": stream, "B": B, "seed": seed,
        "decide": [{k: v for k, v in d.items() if k not in ("margins", "searched")} for d in rec["decide"]],
        "tau": rec["tau"], "query_ids": rec.get("query_ids"), "insert_ids": rec.get("insert_ids"), "epoch_index": [{"epoch": e["epoch"], "n_decide": e["n_decide"], "n_tau": e["n_tau"]} for e in E]}
json.dump(meta, open(out / "trace_meta.json", "w"))
print("epochs", len(E), "decide calls", len(rec["decide"]), "tau", len(rec["tau"]))

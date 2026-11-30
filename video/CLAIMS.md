# Claim ledger (RULES B1)

Every empirical statement in the narration or on screen is traced to its source here.

**Source key:**
- **P** = paper_v3 (`sections/*.tex`, `generated/numbers.tex`, `tab_main_rows.tex`)
- **C** = repo-v3 code
- **T** = real trace (`film/public/data/example.json`; seed 42, 8-segment, new-topic, B=4, STS, epoch 19)
- **L** = verified literature facts (publisher abstracts, checked 2026-11-29)

Two fact-check passes were run: a separate agent checked all script claims, and Codex reviewed the script against the rules. Fixes from both are applied.

## Narration and on-screen claims

| Claim | Source |
|---|---|
| 32 shards; 2 searched per question; summary = 16 k-means centers | P intro.tex, system.tex |
| ~1,000 new passages per epoch; 200 questions per epoch | P system.tex, setup.tex |
| Recent recall = returned share of true top-10 answers from the last 2 epochs | P intro.tex; C metrics.py L198–224 |
| Summary = 24,576 B ("about 25 kB"); all 32 summaries = 786,432 B, more than 200 questions' 662,400 B | P system.tex |
| Budget = bytes of 2, 4 or 8 summaries; message bus counts charged bytes; a budgeted overspend stops the run | P system.tex; C bus.py, run.py L704–708 |
| 100,000 MS MARCO passages; Sentence-Transformers MiniLM; 384 numbers per passage | P setup.tex |
| 3D map = t-SNE of 5,500 sampled passages; colors come from a separate k-means (illustrative grouping) | tools/make_cloud.py (labeled on screen) |
| Query 251172 and its 10 true neighbors in the map | T plus make_cloud.py |
| SPFresh: in-place updates; beats global rebuild; 1% DRAM at peak; single node | L (abstract) |
| DeDrift: updates k-means centers; nearly removes drift loss; up to 100× faster than rebuild | L |
| Gottesbüren et al.: sample- and cluster-based routers; up to 1.72× QPS at 90% recall vs best competitor; static data | L (PVLDB numbers) |
| LIRA: learned partition probing; better accuracy, latency and fan-out trade-off; trained offline | L |
| RaBitQ: D-bit codes with error bound; beats PQ | L |
| Big-ANN NeurIPS'23: streaming track, cluster-by-cluster runbooks; entries beat industry baselines; single machine | L |
| Gap phrased as "among these six" and "to our knowledge, no one had compared refresh, extra search, push and per-arrival sketches under one budget" | P intro.tex, related.tex |
| Earlier study: refresh, third-shard search and push; none best everywhere | P intro.tex |
| Sketch = shared-seed rotation + sign bits (48 B) + 2-byte scale = 50 B; 492× smaller than a summary | P method.tex; C sketch.py L24–58 |
| This passage vs the soup question: true score 0.525, sketch estimate 0.545 | C SketchCodec run on the real vectors (film/src/data/passage.json) |
| 98.2%: top estimate is in the true top 10 (1,000 questions vs first 20,000 streamed passages) | P numbers.tex `RNumSketchArgmaxInTopTen`; gen_static_v3.py |
| f = 0.25; 491 sketches at B = 4; rest pays for extra searches; ≤ 2 extra per question; cutoff from previous epoch; no ground truth used | P method.tex; C evidence.py |
| STS+R refreshes the shard with the most new passages each epoch; STS+A refreshes when sketches predict a payoff | P method.tex |
| Faiss for k-means and exact search; hnswlib HNSW per shard; 29 test functions (37 pytest cases) | C shards.py, metrics.py, tests/ |
| Trace: usual route shards 1 and 10 find 0 of 10 | T |
| Trace: margins 0.245 and 0.241 > θ 0.137; 9 of 10 recovered; shard 25 at 0.135 just under the cutoff | T |
| 14 main conditions = 2 nearest-topic (B = 4, Q = 200) + 12 arrival-time (1 or 8 active shards × 2 streams × B 2/4/8) | P setup.tex |
| 12 earlier methods reused; pilot seeds 40–41; evaluation seeds 42–46; best baseline chosen after the fact from 10 budgeted methods | P setup.tex |
| STS+R: 11/14 wins (CI > 0); mean +6.4 pp; max +24.6; best case 28.6 (round-robin) → 53.2 | P numbers.tex; tab_main_rows |
| STS+R: misses at B = 2 positive but within noise; beats always-fresh in 13/14 (4–16× more bytes) | P results.tex |
| STS+R overall recall: worst −2.5 pp; non-inferior in 9/14 | P numbers.tex |
| STS+A: 12/14 wins; 13/14 within 1 pp overall; worst −0.8 pp; recommended | P numbers.tex; conclusion.tex |
| Control (post hoc): trails STS+R in 14/14, mean 7.3 pp | P numbers.tex `RNumControlSummary` |
| STS beats untuned exact-vector variant EX 14/14 (seed means); 491 sketches vs 31 vectors at B = 4 | P results.tex |
| Q = 800: STS+R ties (+0.3, −0.1 pp) | P numbers.tex |
| Whole new topic in one shard: sketches alone fall behind (14.4 / 22.1 vs 28.6 at B ≤ 4) | P results.tex; tab_main_rows |
| Limitations: simulator, one dataset and one model, pilot shares data, bytes not delay, uncharged costs | P conclusion.tex |
| Future work: higher ingest, more shards and corpora, network latency, bit-level scans, expiring sketches | P conclusion.tex |
| "Our results suggest freshness is mostly a per-vector problem" | P conclusion.tex ("This suggests…") |

## Credits and disclosures

- **Synthetic narration:** the narration uses Fish Audio voice clones of Panhapiseth Lim and, in a cameo, Dr. Priyanka Kumar. This is disclosed on screen.
- **AI assistance:** the AI assistance described in the paper's acknowledgment is disclosed on screen.
- **This video:** the video itself was produced with AI assistance (Claude, with Codex review). This is disclosed on screen.

# Binding rules for the STS final-project film

Sources: the course rubric (20 marks) and Codex's anti-slop rulebook (RULES_codex_raw.md). Where they differ, this file decides. Every scene, script line and frame is checked against it before release.

## A. Rubric coverage (graded; each item gets its own clearly labeled beat)

| Rubric item (marks) | Where in the film | Minimum content |
|---|---|---|
| Title (1) | Cold open → title card | Paper title, author, university, "Final Project" |
| Objectives of *our* project (1) | Act 1 end | Four goals, as our own project's goals |
| Literature survey (5) | Act 3 | ≥5 recent papers (2022–2025), each: contribution, novelty, finding, relation/why chosen, gap; then the shared gap and how we address it |
| Proposed design (3) | Act 4 | Block diagram/workflow of the coordinator, shards, budget split and per-query decision |
| Implementation + results (7) | Acts 5–6 | Real code snapshots from repo-v3; a real per-query trace; benchmark setup; detailed findings with CIs; ablation; exceptions |
| Limitations | Act 7 | Simulator, one corpus/model, uncharged costs, pilot seeds share data |
| Conclusion (2) + future work (1) | Act 7 | Takeaway, contributions, five future directions from the paper |
| References (10–13, APA) | End | 12 genuine references in APA 7, readable |

Runtime: 10:00–12:00 (target 11:30).

## B. Truth

1. Every empirical claim comes from paper_v3 (text, tables, numbers.tex) or repo-v3 code/outputs and is logged in CLAIMS.md (claim → sentence → source → visual).
2. Narration says "we/our" for the research (the paper's acknowledgment credits AI assistants with designing and implementing STS and running the experiments). Never "I built", "I designed", "I ran", or "my simulator". Codex rule 2.2 is overridden for this reason.
3. The worked example is a real trace (seed 42, eight-segment placement, new-topic stream, B = 4, STS, epoch 19, MS MARCO query 251172), labeled on screen as a real trace. Any illustrative value is labeled "Illustrative".
4. Say "percentage points" for recall differences. Keep the qualifications: STS+R 11/14 wins, +6.4 pp mean, up to +24.6, loses up to 2.5 pp overall (non-inferior 9/14). STS+A wins 12/14 and stays within 1 pp overall in 13/14. Exceptions are high query rates and a whole new topic in one shard.
5. Show uncertainty: 95% hierarchical-bootstrap CIs, 5 evaluation seeds (42–46), separate from pilot seeds (40–41).
6. Credits disclose the synthetic narration (Fish Audio voice clones of Panhapiseth Lim and, in a cameo, Dr. Priyanka Kumar) and the AI assistance disclosed in the paper.

## C. Narration

1. 125–150 effective words per minute (dense parts 110–130). Average sentence ≤18 words, maximum 30.
2. Plain meaning first, then the term. At most two new terms per 30 s. Define on screen at first use: vector, shard, coordinator, summary, epoch, recall@10, sketch, STS.
3. Banned: delve, revolutionary, groundbreaking, game-changing, seamless, cutting-edge, unlock, unleash, leverage, transformative, paradigm shift, landscape, tapestry, "imagine a world", "in today's fast-paced world", "everything changed".
4. At most three unfamiliar numbers per sentence.

## D. Look

1. Exactly two type families: **Mona Sans** (variable width/weight; display and text) and **Martian Mono** (numbers, bytes, code). Both are SIL OFL and loaded locally. Fail on fallback.
2. Minimum sizes at 1080p: titles ≥60 px, body ≥40 px, chart labels ≥32 px, captions ≥44 px.
3. ≤35 content words on screen at once (captions excluded).
4. Title-safe x 192–1728, y 108–972. **Caption zone x 192–1728, y 840–972 is reserved; all other text ends above y = 808.** Essential objects stay within x 96–1824, y 54–1026.
5. Text contrast ≥4.5:1, essential graphics ≥3:1.
6. Semantic colors (never color alone; always paired with a label or shape):
   - Ink #141413 is the coordinator.
   - Paper #F6F3EC is the light background.
   - UTPB orange #E35205 marks **new** passages and sketches.
   - Slate #5B6B7F marks **old** summaries.
   - Teal #1F8A84 marks gains or "found".
   - Vermilion #C2410C with a hatch pattern marks losses.
   - Grays mark baselines.
7. Color script:
   - Act 1: charcoal/amber.
   - Act 2: ivory/slate.
   - Act 3: editorial ivory.
   - Act 4: blueprint ink with orange.
   - Acts 5–6: neutral analytical framing with teal gains and vermilion losses.
   - Act 7: warm ivory.
8. Banned visuals:
   - purple-blue gradients, meaningless particles, glowing brains, robot hands, code rain, lens flares, emoji
   - clip-art icons, centered bullet slides, "title + three cards" templates
   - 3D with no mapped concept, fake UI gibberish

## E. Motion

1. Every shot moves with intent (routing, arrival, comparison, budget depletion, attention shift). Composition is never unchanged for more than 8 s.
2. Camera:
   - dolly for hierarchy, pan to follow transfers
   - orbit to reveal space, never while reading
   - push-in for decisions, rack focus for attention shifts
3. Eased motion only. Linear motion is allowed only for constant processes. No elastic overshoot on data, no handheld shake.
4. Transitions: causal match cuts, object-preserving morphs, and dissolves of 200–500 ms. No wipes, spins, glitches or zoom tunnels.
5. At most three moving attention groups at once, and one primary.
6. A visual event lands within ±200 ms of its spoken trigger. Definitions may land 300–700 ms early.
7. Readable text holds for at least max(2 s, words/3 + 0.5 s).

## F. Data

1. All 14 conditions are shown with consistent scales, recent and overall recall together, CIs visible, comparators named, zero baselines, labeled axes.
2. Numbers animate to exact values without overshoot. No slot-machine counters.

## G. Assets

1. Logos are official or brand-accurate, used only to name the tool they stand for, undistorted, with clear space; sources are recorded in ASSETS.md. Where no official logo exists, the name is set in text (Faiss, HNSW).
2. Every 3D asset maps to a concept in this table:

| 3D asset | Concept |
|---|---|
| Rooms | Shards |
| Desk | Coordinator |
| Catalog cards / rings | Summaries |
| Tags | Sketches |
| Orb | Query |
| Cubes | Passages |

## H. Audio

1. Master to −16 LUFS integrated (±1), true peak ≤ −1 dBTP, measured on the delivered file.
2. Music sits ≥18 dB under speech, and ≥24 dB under it (or off) during definitions and numbers.
3. At most 3 SFX cues per 10 s, each meaning an event, synced within ±80 ms.
4. Voice QA: ASR WER ≤2%, with zero errors in names, numbers, negations and method labels.

## I. Captions

1. WebVTT/SRT plus a captioned render.
2. Each cue: ≤2 lines, ≤42 characters per line, ≤16 words, ≤20 characters per second, 1–7 s long.
3. Captions sit in the reserved zone, left-aligned on a high-contrast backplate, synced within ±100 ms.

## J. Automated QA (scripted) and release gate

1. **Text-box checks:** each text box's bounds are logged per sampled frame. The checks fail on:
   - boxes outside safe areas
   - text intruding into the caption zone
   - unintended overlaps
   - clipping
   - font sizes below the minimums
   - word-count limits being exceeded
2. **Motion check:** frame differencing flags static spans longer than 8 s.
3. **Media checks:**
   - ASR vs script
   - caption timing
   - loudness and true peak
   - runtime 600–720 s
   - black frames
4. **Scoring:**
   - Categories: story, narration, visual craft, motion, scientific fidelity, assets, audio, accessibility, technical QA.
   - Each scores 0–5 and must be ≥4.
   - Any hard fail blocks release: a fabricated claim, a hidden trade-off, a misleading chart, missing uncertainty, unreadable text, overlap or clipping, a narration error, or a runtime violation.
5. **Review agents:** Codex reviews the script and sampled frames against these rules. A separate checklist agent audits rubric coverage.

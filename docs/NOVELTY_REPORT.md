# Novelty check: maintenance of stale shard summaries in sharded vector search

Scope: five candidate ideas, compared against prior work in federated and selective search, distributed and partitioned ANN, result caching over incremental indices, and freshness or crawl scheduling. Bibliographic data comes from Crossref, cross-checked against arXiv and DBLP pages. Mechanism descriptions are from the papers' text where I could read it; where I could not, they are marked [abstract-level].

## Overall verdict

| # | Idea | Novelty | Closest prior art |
|---|------|---------|-------------------|
| 1 | Pushed vectors as routing exemplars | **Mechanism not novel. The combination and setting are plausibly novel.** | ReDDE/CRCS/CSI (Si & Callan 2003; Shokouhi 2007); hRt sample-based routing (Gottesbüren et al., PVLDB 2025); Pyramid (2019) |
| 2 | Evidence-triggered extra search | Moderate | Rank-S cutoff from CSI evidence (Kulkarni et al. 2012); TPUT threshold pruning (Cao & Wang 2004); adaptive nprobe (Li et al. 2020; LIRA 2025) |
| 3 | Delta / append-only summaries | Low to moderate | PlanetP gossip of summaries (2003); segment-level indexes in Milvus/Manu; Shokouhi et al. 2007 (full refresh); BIRCH/coreset mergeable summaries |
| 4 | Byte-budgeted portfolio allocator | Moderate in this setting | Han et al., WWW 2020 (adversarial bandit over recrawl strategies under budget); Bandits with Knapsacks (JACM 2018); Olston & Widom 2002 |
| 5 | Miss estimation from pushed samples | **Estimator not novel (ReDDE is the same scaled-sample estimator). The estimand and use are plausibly novel.** | ReDDE (2003); Ipeirotis et al. 2005; Blanco et al., SIGIR 2010 |

The defensible headline is not "sample-based routing". It is closer to this: **a streaming, recency-restricted centralized sample index for dense vectors, under a shared byte budget, whose samples serve at once as result candidates, routing evidence, and an unbiased miss estimator, traded off against summary refresh.**

---

## Idea 1: Pushed vectors as routing exemplars

### Closest prior work

**1. Query-based sampling plus a centralized sample index (CSI) and sample-based resource selection.**
- Callan & Connell, "Query-based sampling of text databases," ACM TOIS 19(2):97–130, 2001. https://doi.org/10.1145/382979.383040
- Si & Callan, "Relevant document distribution estimation method for resource selection" (ReDDE), SIGIR 2003, pp. 298–305. https://doi.org/10.1145/860435.860490
- Shokouhi, "Central-rank-based collection selection in uncooperative distributed information retrieval" (CRCS), ECIR 2007, LNCS 4425, pp. 160–172. https://doi.org/10.1007/978-3-540-71496-5_17
- Kulkarni, Tigelaar, Hiemstra & Callan, "Shard ranking and cutoff estimation for topically partitioned collections" (Rank-S), CIKM 2012, pp. 555–564. https://doi.org/10.1145/2396761.2396833
- Survey: Shokouhi & Si, "Federated Search," FnTIR 5(1):1–102, 2011. https://doi.org/10.1561/1500000010

**How CSI and ReDDE work.** The formulas below are verified against Nguyen et al. (arXiv:1609.04556, §5.3.4), which restates them.
- The broker obtains a sample S_i of documents from each collection C_i, originally through query-based sampling. It indexes all samples together as one CSI, and each sampled document keeps its collection id.
- At query time the broker runs the query against the CSI.
- ReDDE estimates each sampled document's rank in the full centralized collection: centralRank(d) = Σ over sampled d' ranked above d of |C_{c(d')}| / |S_{c(d')}|.
- It then estimates the number of relevant documents per collection as Rel(C_i, q) = (|C_i| / |S_i|) · Σ_{d∈S_i} P(rel | d, q), where P(rel | d, q) = k if centralRank(d) < ratio·|C_all|. The ratio is typically 0.002–0.005.
- CRCS replaces the hard cutoff with a weight that decays with the document's rank in the CSI.
- Rank-S uses the CSI ranking both to rank shards and to decide how many to search (an exponentially decaying vote).

**Relation to idea 1.** The core mechanism is the same: the broker holds raw items labeled with their source id, and a query that is close to source s's sampled items raises s's routing score. **This is about 20 years old and must be credited explicitly.** Differences that remain:
- CSI samples are drawn once, or refreshed rarely. Shokouhi et al. 2007, already cited, study when to refresh them. The samples are uniform over the whole collection. Idea 1's samples are **only the newest, not-yet-summarized vectors**, so the sample is aimed at the gap left by stale summaries rather than replacing the summaries.
- The CSI is a selection device only. Sampled documents are not returned as results, and result-merging work such as Si & Callan's SSL (TOIS 2003) uses them only to calibrate scores. In idea 1 the pushed vectors are also **direct result candidates**, which makes the coordinator a small delta index or result source.
- CSI samples come from querying uncooperative sources. Idea 1 uses **cooperative push under a byte budget that competes with summary refresh**, which ReDDE and CRCS never model.

**2. Sample-based routing in partitioned and distributed ANN.**
- Gottesbüren, Dhulipala, Jayaram & Łącki, "Unleashing Graph Partitioning for Large-Scale Nearest Neighbor Search," PVLDB 18(6):1649–1662, 2025. https://doi.org/10.14778/3725688.3725696 (arXiv:2403.01797)
  - Their **hRt** router takes a uniform random sample of points, each labeled with its shard, and retrieves the query's near sample points through sorting-LSH. It ranks shards by MinDist, the distance to the closest retrieved sample point of each shard. A distance-decayed **voting** variant appears in their Appendix B.
  - **kRt** uses hierarchical k-means representatives per shard and was better empirically.
  - **This is the closest vector-search prior art for the routing half of idea 1.** It is static: built once and with no freshness concern, and the sampled points are not used as results.
- Deng, Yan, Ng, Jiang & Cheng, "Pyramid: A General Framework for Distributed Similarity Search on Large-scale Datasets," IEEE BigData 2019, pp. 1066–1071. https://doi.org/10.1109/BigData47090.2019.9006219
  - A meta-HNSW over a sample of k-means-aggregated points routes each query to the sub-datasets.
  - It is a static coordinator-side routing structure; updates are not addressed.
- Vecchiato, Lucchese, Nardini & Bruch, "A Learning-to-Rank Formulation of Clustering-Based ANN Search," SIGIR 2024, pp. 2261–2265. https://doi.org/10.1145/3626772.3657931
  - Learns linear routing functions, which can be read as learned cluster representatives, offline from queries and their ground-truth partitions.
- Zeng et al., "LIRA: A Learning-based Query-aware Partition Framework for Large-scale ANN Search," WWW 2025, pp. 2729–2741. https://doi.org/10.1145/3696410.3714633
  - A learned probing model with per-query nprobe. It needs retraining as the data drifts.

**3. Synopses of new content shipped to a front-end.**
- Blanco, Bortnikov, Junqueira, Lempel, Telloli & Zaragoza, "Caching search engine results over incremental indices," SIGIR 2010, pp. 82–89. https://doi.org/10.1145/1835449.1835466
  - The indexing pipeline sends **synopses of newly indexed documents** to the result cache. An invalidator checks each synopsis against cached queries to decide which cached results are stale.
  - Like idea 1, it pushes compact evidence about new data to the query-serving tier so that the tier can detect affected queries. Unlike idea 1, it does not route queries or supply results; it only invalidates the cache.
  - Follow-up: Bortnikov, Lempel & Vornovitsky, "Caching for Realtime Search," ECIR 2011, LNCS 6611, pp. 104–116.

**4. Recency tiers searched separately.** These systems search the freshest data separately. They do not sample it at the router.
- Milvus (SIGMOD 2021) and Manu (2022, already cited): growing segments are searched alongside sealed ones. Milvus docs and Zilliz material describe growing segments as brute-force/FLAT or a temporary in-memory index; this varies by version and is [not verified in the paper text].
- FreshDiskANN (Singh et al., arXiv:2105.09613, 2021): an in-memory TempIndex for recent inserts, merged into the SSD index by StreamingMerge.
- Twitter Earlybird (Busch et al., ICDE 2012, pp. 1360–1369): time-ordered segments with one active segment.

### What is plausibly novel
1. **A recency-restricted, streaming CSI.** Only vectors not yet covered by a published summary are sampled and pushed. The sample complements the stale summary rather than replacing it. I found no federated-search or ANN paper that samples only the unsummarized delta.
2. **Triple use of the same bytes**: (a) result candidates, (b) shard-labeled routing evidence, (c) a sample for miss estimation (idea 5). ReDDE uses samples for (b) and an estimate, never for (a). Blanco et al. use synopses for something close to (b)/(c) in a cache, never for (a). The FreshDiskANN and Milvus delta tiers do (a) at the shard, never at the router.
3. **An explicit byte-budget trade-off** between sending raw new vectors and re-sending summaries. No CSI paper treats sample bytes and representation-refresh bytes as one budget.
4. **Interaction with arrival-time placement.** Under segment-style placement, exemplars identify the "active" shards almost for free, whereas centroid summaries of active shards churn. This is a setting-specific observation, not a method claim, but it is a useful one.

### Suggested framing
"We adapt the centralized-sample-index idea from federated search (ReDDE, CRCS) and sample-based shard routing in ANN (hRt [Gottesbüren et al.]) to the streaming-insert regime. The coordinator keeps a *delta sample index* of the newest pushed vectors, and the same bytes serve as result candidates, routing evidence, and a miss-rate estimator." Do not claim that sample-based routing is new.

---

## Idea 2: Evidence-triggered extra search

### Closest prior work
- **Rank-S / SHiRE** (Kulkarni et al., CIKM 2012). The number of shards searched per query is chosen from the CSI result distribution: shards stop being added once their decayed votes fall below a threshold. The cutoff is driven by sample evidence, not by gaps between summary scores.
- **ShRkC** (Kulkarni, SPIRE 2015, LNCS) and **Taily** (Aly, Hiemstra & Demeester, SIGIR 2013, pp. 673–682, https://doi.org/10.1145/2484028.2484033) also choose the cutoff per query. Taily selects shards whose estimated score-distribution tail exceeds a threshold, using term statistics rather than samples.
- **Distributed top-k with threshold pruning.** Cao & Wang, "Efficient top-K query calculation in distributed networks" (TPUT), PODC 2004, pp. 206–215, https://doi.org/10.1145/1011767.1011798, together with Fagin's TA family. A source is contacted or kept only if a bound on its best possible score can beat the current k-th aggregate. Idea 2 is a probabilistic, sample-based analogue: "an exemplar from s beats the current 10th-best, so s is worth searching."
- **Adaptive per-query ANN effort.** Li, Zhang, Andersen & He, "Improving ANN Search through Learned Adaptive Early Termination," SIGMOD 2020, pp. 2539–2554, https://doi.org/10.1145/3318464.3380600. LIRA (WWW 2025) learns nprobe per query. Both are learned offline and assume a static index.

### Overlap
Using CSI evidence to decide how many and which extra sources to search is in Rank-S. The threshold-against-the-current-k-th idea is classic distributed top-k.

### What is plausibly novel
- The trigger compares **fresh, shard-labeled witnesses against the running k-th result after the first-round search.** It is therefore a two-round, result-conditioned decision, and it fires specifically when stale summaries under-rank a shard.
- The gap rule is score-only and uses the stale summary. The witness rule uses evidence the summary cannot contain.
- **Subtle point to state in the paper.** If the witness itself beats the 10th-best, it is already in the merged result through dual use. So the extra search pays off only through the witness's *unpushed neighbors* in shard s. The rule is really betting on local density of new data around the witness. Present it that way, and report how often an extra search adds items beyond the witness itself.

### Suggested framing
"A sample-witness analogue of threshold-based distributed top-k (TPUT) and of CSI-driven cutoff estimation (Rank-S), specialized to stale summaries."

---

## Idea 3: Delta / append-only shard summaries

### Closest prior work
- **PlanetP** (Cuenca-Acuna, Peery, Martin & Nguyen, HPDC 2003, pp. 236–246, https://doi.org/10.1109/HPDC.2003.1210033). Peers publish compact content summaries (Bloom filters) to a replicated directory and gossip *changes*. It is the classic case of incremental summary dissemination for routing [abstract/secondary-level].
- **SIMPEER** (Doulkeridis, Vlachou, Kotidis & Vazirgiannis, "Peer-to-Peer Similarity Search in Metric Spaces," VLDB 2007, pp. 986–997). Super-peers route similarity queries using **cluster summaries of peer data**. This is the closest vector-like analogue of centroid summaries at a router; it maintains them under churn [abstract-level].
- **Segment-level indexes in LSM-style vector databases** (Milvus SIGMOD 2021; Manu 2022). New data forms new segments, each with its own index, so the set of index structures is effectively append-only. Milvus does not, as far as I could verify, route by per-segment centroids at the proxy.
- **Shokouhi, Baillie & Azzopardi 2007** (already cited) refresh the whole representation. Ada-IVF, Quake, SPFresh and DeDrift (already cited) update centroids **locally inside one index**, not across a coordinator link.
- Mergeable summaries in general: BIRCH clustering features, and streaming k-means / coreset merge-and-reduce. These are textbook constructions; I did not pull exact citations.

### What is plausibly novel
- I found no prior work that does the specific comparison in the federated vector-routing setting: **publish k′ centroids of only the unpublished vectors as additional summary rows, versus re-clustering and re-sending the whole 16-center summary, under the same byte budget.**
- This is a design point, not a new technique. Its value lies in the measured trade-off. Delta centers are cheap and fresh, but they fragment the summary, and routing over more centers is noisier. Arrival-time placement also makes delta centers concentrate on the active shards.

### Suggested framing
"An append-only (LSM-like) summary log, analogous to segment-level indexes in Milvus and Manu and to incremental summary dissemination in P2P IR (PlanetP)." Present it as a baseline or ablation, not a headline contribution.

---

## Idea 4: Online byte-budgeted portfolio allocator

### Closest prior work
- **Han, Bendersky, Gajda, Novikov, Najork, Brodowsky & Popescul, "Adversarial Bandits Policy for Crawling Commercial Web Content," WWW 2020, pp. 407–417.** https://doi.org/10.1145/3366423.3380125
  - A K-armed adversarial bandit (EXP3-style) mixes several recrawl strategies (uniform, change-weighted, access-weighted, LambdaCrawl) under a crawl budget. The authors report the largest gains under tight budgets.
  - **This is the closest analogue:** a bandit over heterogeneous maintenance policies under a resource budget.
  - The difference: their arms are alternative refresh *orderings* of the same action type, while idea 4 splits bytes across *different action types* (refresh, extra search, push).
- **Badanidiyuru, Kleinberg & Slivkins, "Bandits with Knapsacks," JACM 65(3), 2018, pp. 1–55.** https://doi.org/10.1145/3164539
  - The formal model for bandits under resource consumption: each action costs budget and the total budget is fixed. It suits per-byte yield accounting.
- **Kolobov, Peres, Lubetzky & Horvitz, "Optimal Freshness Crawl Under Politeness Constraints," SIGIR 2019, pp. 495–504.** https://doi.org/10.1145/3331184.3331241
  - Optimal allocation of a crawl budget across URLs under constraints. It concerns a single action type.
- Already cited and still relevant: Olston & Widom 2002 (bandwidth-constrained best-effort synchronization with priorities) and Pandey & Olston (search-impact-driven allocation).

### What is plausibly novel
- **Splitting one byte budget across qualitatively different action types** in a sharded vector-search coordinator: summary bytes, extra-search bytes, and raw-vector bytes. The decision uses observed per-byte yield, such as new items entering the top-10. I found no vector-DB or federated-search paper that does this.
- **Caveats to address:**
  - Yield is not additive across arms, since push and extra search can recover the same neighbors. Report marginal yield, not standalone yield.
  - "Entered the top-10" is observable without ground truth, but it rewards displacing a nearly equal item. Validate the yield signal against true recall on a subset.
  - Refresh has delayed reward, whereas push and extra search pay off immediately. A plain EXP3 or UCB will under-credit refresh, so consider a discounted or epoch-lagged credit.

### Suggested framing
"A budgeted bandit (BwK-style) generalization of strategy-mixing crawl policies (Han et al. 2020) to heterogeneous maintenance actions." If the implementation is a simple proportional or greedy split by recent per-byte yield rather than a true bandit, say so; do not oversell it as bandit learning.

---

## Idea 5: Miss estimation from pushed samples

### Closest prior work
- **ReDDE (Si & Callan 2003)** already is an unbiased-style scaled sampling estimator. It counts sampled documents above a rank threshold and multiplies by |C_i|/|S_i| to estimate per-collection relevant counts for *real* queries, with no held-out probes.
- **Ipeirotis, Ntoulas, Cho & Gravano 2005** (already cited) estimate summary change from samples. **Callan & Connell 2001** cover sample sizes and representativeness.
- **Blanco et al. 2010** use new-document synopses to decide, per cached query, whether new data affects its results. This is an exact per-query test, not a statistical estimate.
- Pandey & Olston (already cited) estimate the impact of refreshing on result quality.

### Overlap
The Horvitz–Thompson-style scaling (count of sample hits × 1/inclusion probability) is exactly ReDDE's scale factor. The estimator is not novel.

### What is plausibly novel
- **The estimand.** It is the *router's miss count on recent data*: the number of new vectors in unsearched shards that would have entered the top-k. ReDDE estimates relevant documents per collection for selection, not the error of a separate router.
- **The source of the sample.** The sample is a free by-product of push, with a known inclusion probability (uniform push rate p). The estimate is computed on live workload queries, which removes the 64-query probe and its workload-mismatch problem.
- **Use as a control signal.** The per-shard miss estimate can drive refresh priority and the allocator in idea 4.

### Precise statement to make it correct
Define the estimand relative to the returned threshold. For a query q with returned k-th score τ_q, and for an unsearched shard s:

M_s(q) = |{ v ∈ New_s : score(q, v) > τ_q }|

The estimator is M̂_s(q) = (1/p) · |{ v ∈ Pushed_s : score(q, v) > τ_q }|. It is unbiased if each new vector is pushed independently with probability p, which corresponds to Bernoulli or Poisson sampling.

Two caveats belong in the paper:
1. If the push sample also enters the result set (dual use), τ_q depends on the sample, so it is not independent of it. Either compute τ_q from the shard results alone, or note that the bias is small.
2. This counts new items beating the current k-th, which is an upper bound on true top-k misses among new data. It is not exactly "missed true neighbors", because several such items compete for the same k slots.

"Newest-first" push is not a uniform sample. Use random push, or stratify by arrival time with known per-stratum rates, for the estimator to be unbiased.

### Suggested framing
"A ReDDE-style scaled-sample estimator, re-targeted from 'how many relevant documents does collection i hold' to 'how many recent neighbors did the router miss', computed for free on live queries from the push sample."

---

## Other systems checked (for related work; not close to any one idea)

| Work | Relevance |
|------|-----------|
| Harmony (Xu et al., PACMMOD 3(4), 2025, pp. 1–28, https://doi.org/10.1145/3749167) | Distributed vector database. Partitions by both dimension and vector and prunes early using distance monotonicity. Concerns load balance and communication, not stale routing or freshness. |
| DistributedANN (Adams et al., arXiv:2509.06046, 2025; ICML 2025 VecDB workshop) | One DiskANN graph spread across about 1,000 machines, with an in-memory head index. Argues against partition-and-route designs. No staleness model. [abstract-level] |
| RAGRoute (EuroMLSys 2025, arXiv:2502.19280) | Learned source routing for federated RAG. Static sources. |
| QVCache (arXiv:2602.02057, 2026) | Query-aware semantic cache for vector search. Possibly relevant to the result-cache side of idea 1. [not read in detail] |
| SOAR, SPANN, LIRA redundancy | Spilling and redundant assignment as an alternative to extra search. Not maintenance-oriented. |

---

## BibTeX (verified against Crossref metadata unless flagged)

```bibtex
@article{callan2001qbs,
  author  = {Callan, Jamie and Connell, Margaret},
  title   = {Query-Based Sampling of Text Databases},
  journal = {ACM Transactions on Information Systems},
  volume  = {19}, number = {2}, pages = {97--130}, year = {2001},
  doi     = {10.1145/382979.383040}
}

@inproceedings{si2003redde,
  author    = {Si, Luo and Callan, Jamie},
  title     = {Relevant Document Distribution Estimation Method for Resource Selection},
  booktitle = {Proceedings of the 26th Annual International ACM SIGIR Conference on Research and Development in Information Retrieval},
  pages     = {298--305}, year = {2003},
  doi       = {10.1145/860435.860490}
}

@inproceedings{shokouhi2007crcs,
  author    = {Shokouhi, Milad},
  title     = {Central-Rank-Based Collection Selection in Uncooperative Distributed Information Retrieval},
  booktitle = {Advances in Information Retrieval (ECIR 2007)},
  series    = {Lecture Notes in Computer Science}, volume = {4425},
  pages     = {160--172}, year = {2007}, publisher = {Springer},
  doi       = {10.1007/978-3-540-71496-5_17}
}

@inproceedings{kulkarni2012ranks,
  author    = {Kulkarni, Anagha and Tigelaar, Almer S. and Hiemstra, Djoerd and Callan, Jamie},
  title     = {Shard Ranking and Cutoff Estimation for Topically Partitioned Collections},
  booktitle = {Proceedings of the 21st ACM International Conference on Information and Knowledge Management (CIKM)},
  pages     = {555--564}, year = {2012},
  doi       = {10.1145/2396761.2396833}
}

@article{shokouhi2011federated,
  author  = {Shokouhi, Milad and Si, Luo},
  title   = {Federated Search},
  journal = {Foundations and Trends in Information Retrieval},
  volume  = {5}, number = {1}, pages = {1--102}, year = {2011},
  doi     = {10.1561/1500000010}
}

@article{gottesburen2025unleashing,
  author  = {Gottesb{\"u}ren, Lars and Dhulipala, Laxman and Jayaram, Rajesh and {\L}{\k{a}}cki, Jakub},
  title   = {Unleashing Graph Partitioning for Large-Scale Nearest Neighbor Search},
  journal = {Proceedings of the VLDB Endowment},
  volume  = {18}, number = {6}, pages = {1649--1662}, year = {2025},
  doi     = {10.14778/3725688.3725696}
}

@inproceedings{deng2019pyramid,
  author    = {Deng, Shiyuan and Yan, Xiao and Ng, Kelvin Kai Wing and Jiang, Chenyu and Cheng, James},
  title     = {Pyramid: A General Framework for Distributed Similarity Search on Large-scale Datasets},
  booktitle = {2019 IEEE International Conference on Big Data (Big Data)},
  pages     = {1066--1071}, year = {2019},
  doi       = {10.1109/BigData47090.2019.9006219}
}

@inproceedings{vecchiato2024ltr,
  author    = {Vecchiato, Thomas and Lucchese, Claudio and Nardini, Franco Maria and Bruch, Sebastian},
  title     = {A Learning-to-Rank Formulation of Clustering-Based Approximate Nearest Neighbor Search},
  booktitle = {Proceedings of the 47th International ACM SIGIR Conference on Research and Development in Information Retrieval},
  pages     = {2261--2265}, year = {2024},
  doi       = {10.1145/3626772.3657931}
}

@inproceedings{zeng2025lira,
  author    = {Zeng, Ximu and Deng, Liwei and Chen, Penghao and Chen, Xu and Su, Han and Zheng, Kai},
  title     = {{LIRA}: A Learning-based Query-aware Partition Framework for Large-scale {ANN} Search},
  booktitle = {Proceedings of the ACM on Web Conference 2025 (WWW)},
  pages     = {2729--2741}, year = {2025},
  doi       = {10.1145/3696410.3714633}
}

@inproceedings{blanco2010caching,
  author    = {Blanco, Roi and Bortnikov, Edward and Junqueira, Flavio and Lempel, Ronny and Telloli, Luca and Zaragoza, Hugo},
  title     = {Caching Search Engine Results over Incremental Indices},
  booktitle = {Proceedings of the 33rd International ACM SIGIR Conference on Research and Development in Information Retrieval},
  pages     = {82--89}, year = {2010},
  doi       = {10.1145/1835449.1835466}
}

@inproceedings{han2020bandits,
  author    = {Han, Shuguang and Bendersky, Michael and Gajda, Przemek and Novikov, Sergey and Najork, Marc and Brodowsky, Bernhard and Popescul, Alexandrin},
  title     = {Adversarial Bandits Policy for Crawling Commercial Web Content},
  booktitle = {Proceedings of The Web Conference 2020 (WWW)},
  pages     = {407--417}, year = {2020},
  doi       = {10.1145/3366423.3380125}
}

@article{badanidiyuru2018bwk,
  author  = {Badanidiyuru, Ashwinkumar and Kleinberg, Robert and Slivkins, Aleksandrs},
  title   = {Bandits with Knapsacks},
  journal = {Journal of the ACM},
  volume  = {65}, number = {3}, pages = {1--55}, year = {2018},
  doi     = {10.1145/3164539}
}

@inproceedings{cao2004tput,
  author    = {Cao, Pei and Wang, Zhe},
  title     = {Efficient Top-K Query Calculation in Distributed Networks},
  booktitle = {Proceedings of the 23rd Annual ACM Symposium on Principles of Distributed Computing (PODC)},
  pages     = {206--215}, year = {2004},
  doi       = {10.1145/1011767.1011798}
}

@inproceedings{li2020learned,
  author    = {Li, Conglong and Zhang, Minjia and Andersen, David G. and He, Yuxiong},
  title     = {Improving Approximate Nearest Neighbor Search through Learned Adaptive Early Termination},
  booktitle = {Proceedings of the 2020 ACM SIGMOD International Conference on Management of Data},
  pages     = {2539--2554}, year = {2020},
  doi       = {10.1145/3318464.3380600}
}

@inproceedings{wang2021milvus,
  author    = {Wang, Jianguo and Yi, Xiaomeng and Guo, Rentong and Jin, Hai and Xu, Peng and Li, Shengjun and Wang, Xiangyu and Guo, Xiangzhou and Li, Chengming and Xu, Xiaohai and Yu, Kun and Yuan, Yuxing and Zou, Yinghao and Long, Jiquan and Cai, Yudong and Li, Zhenxiang and Zhang, Zhifeng and Mo, Yihua and Gu, Jun and Jiang, Ruiyi and Wei, Yi and Xie, Charles},
  title     = {Milvus: A Purpose-Built Vector Data Management System},
  booktitle = {Proceedings of the 2021 International Conference on Management of Data (SIGMOD)},
  pages     = {2614--2627}, year = {2021},
  doi       = {10.1145/3448016.3457550}
}

@misc{singh2021freshdiskann,
  author        = {Singh, Aditi and Subramanya, Suhas Jayaram and Krishnaswamy, Ravishankar and Simhadri, Harsha Vardhan},
  title         = {{FreshDiskANN}: A Fast and Accurate Graph-Based {ANN} Index for Streaming Similarity Search},
  year          = {2021},
  eprint        = {2105.09613},
  archivePrefix = {arXiv},
  primaryClass  = {cs.IR}
}

@inproceedings{aly2013taily,
  author    = {Aly, Robin and Hiemstra, Djoerd and Demeester, Thomas},
  title     = {Taily: Shard Selection Using the Tail of Score Distributions},
  booktitle = {Proceedings of the 36th International ACM SIGIR Conference on Research and Development in Information Retrieval},
  pages     = {673--682}, year = {2013},
  doi       = {10.1145/2484028.2484033}
}

@inproceedings{cuenca2003planetp,
  author    = {Cuenca-Acuna, Francisco Matias and Peery, Christopher and Martin, Richard P. and Nguyen, Thu D.},
  title     = {{PlanetP}: Using Gossiping to Build Content Addressable Peer-to-Peer Information Sharing Communities},
  booktitle = {Proceedings of the 12th IEEE International Symposium on High Performance Distributed Computing (HPDC)},
  pages     = {236--246}, year = {2003},
  doi       = {10.1109/HPDC.2003.1210033}
}

@article{xu2025harmony,
  author    = {Xu, Qian and Zhang, Feng and Li, Chengxi and Cao, Lei and Chen, Zheng and Zhai, Jidong and Du, Xiaoyong},
  title     = {{HARMONY}: A Scalable Distributed Vector Database for High-Throughput Approximate Nearest Neighbor Search},
  journal   = {Proceedings of the ACM on Management of Data},
  volume    = {3}, number = {4}, pages = {1--28}, year = {2025},
  doi       = {10.1145/3749167}
}
```

Optional extras, all with verified metadata:
- Kolobov et al., "Optimal Freshness Crawl Under Politeness Constraints," SIGIR 2019, pp. 495–504, doi 10.1145/3331184.3331241.
- Bortnikov, Lempel & Vornovitsky, "Caching for Realtime Search," ECIR 2011, LNCS 6611, pp. 104–116, doi 10.1007/978-3-642-20161-5_12.
- Busch et al., "Earlybird: Real-Time Search at Twitter," ICDE 2012, pp. 1360–1369, doi 10.1109/ICDE.2012.149.
- Doulkeridis et al., "Peer-to-Peer Similarity Search in Metric Spaces" (SIMPEER), VLDB 2007, pp. 986–997. No DOI; the VLDB 2007 proceedings are at vldb.org/conf/2007/papers/research/p986-doulkeridis.pdf.

## Flags and unverified items
- **Pyramid** first-author given name is "Shiyuan". Crossref renders the third author as "K.W. Ng Kelvin", which I normalized to Ng, Kelvin Kai Wing following DBLP and arXiv. The arXiv preprint (1906.10602) has a shorter title.
- **Harmony.** Crossref lists PACMMOD 3(4), pp. 1–28, issued September 2025. Some sites label it "SIGMOD '26". Use the PACMMOD citation.
- **Milvus growing-segment search behavior** (FLAT/brute-force versus interim index) comes from docs, blogs, and code summaries, and varies by version. It is not in the SIGMOD 2021 paper text I checked. Cite the Milvus documentation or Manu for it, not the SIGMOD 2021 paper.
- **ReDDE formulas** were checked against the faithful restatement in Nguyen et al. (arXiv:1609.04556). I could not download the original SIGIR 2003 PDF: the UMass link served a different paper.
- **SIMPEER, PlanetP, DistributedANN**: mechanism descriptions are abstract-level or from secondary sources only.
- **hRt / kRt details** of Gottesbüren et al. were read from the arXiv v1 HTML. The PVLDB version may differ slightly.
- **Kulkarni & Callan 2015, Shokouhi et al. 2007, Ipeirotis 2005, Olston & Widom 2002, Pandey & Olston** were already in your bibliography and were not re-verified here.
- I found **no paper** that pushes only the newest unsummarized vectors to a router and uses them as both results and routing evidence, or that budget-splits pushes against summary refresh. These searches can miss very recent arXiv work from 2026, so a final Google Scholar pass on "streaming centralized sample index" and "delta sample routing vector" before submission is advisable.

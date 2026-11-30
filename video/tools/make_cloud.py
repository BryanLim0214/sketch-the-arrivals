"""3D map of real MS MARCO embeddings for the video: 32 shards (spherical k-means like the paper) + new arrivals.
Writes film/public/data/cloud.json: points [x,y,z,shard,isNew], and a real query with its true top-10."""
import json, numpy as np
from pathlib import Path
import faiss
from sklearn.manifold import TSNE
R = Path(r"E:\DistributedDatabaseProject\repo-v3\data")
init = np.load(R / "initial_vectors.npy"); stream = np.load(R / "stream_vectors.npy")
rng = np.random.default_rng(7)
km = faiss.Kmeans(384, 32, niter=25, spherical=True, seed=1234); km.train(init)
_, lab_init = km.index.search(init, 1)
ex = json.load(open("E:/DistributedDatabaseProject/video/film/public/data/example.json"))
sid = np.load(R / "stream_ids.npy"); qids = np.load(R / "test_query_ids.npy"); tq = np.load(R / "test_queries.npy")
pos = {int(v): i for i, v in enumerate(sid)}
iid = np.load(R / "initial_ids.npy"); ipos = {int(v): i for i, v in enumerate(iid)}
gt_rows = [pos[g["id"]] for g in ex["gt"] if g["id"] in pos]
gt_init = [ipos[g["id"]] for g in ex["gt"] if g["id"] not in pos and g["id"] in ipos]
print("gt in stream", len(gt_rows), "gt in initial", len(gt_init))
q_vec = tq[int(np.where(qids == ex["query_id"])[0][0])]
si = rng.choice(np.setdiff1d(np.arange(len(init)), gt_init), 4200 - len(gt_init), replace=False)
si = np.concatenate([si, np.array(gt_init, dtype=int)])
pool = np.setdiff1d(np.arange(len(stream)), gt_rows)
ss = np.concatenate([rng.choice(pool, 1300 - len(gt_rows), replace=False), np.array(gt_rows)])
X = np.vstack([init[si], stream[ss], q_vec[None, :]])
lab = np.concatenate([lab_init[si, 0], km.index.search(stream[ss], 1)[1][:, 0], [-1]])
isnew = np.concatenate([np.zeros(len(si)), np.ones(len(ss)), [2]])
role = np.concatenate([np.zeros(len(si) - len(gt_init)), np.ones(len(gt_init)), np.zeros(len(ss) - len(gt_rows)), np.ones(len(gt_rows)), [2]])
isnew[len(si) - len(gt_init):len(si)] = 1
Y = TSNE(n_components=3, perplexity=40, init="pca", random_state=3, max_iter=1000).fit_transform(X)
Y = (Y - Y.mean(0)) / np.abs(Y).max() * 6.0
pts = [[round(float(a), 3), round(float(b), 3), round(float(c), 3), int(l), int(n), int(r)] for (a, b, c), l, n, r in zip(Y, lab, isnew, role)]
json.dump({"note": "t-SNE (3D) of 5,500 real MS MARCO passage embeddings (MiniLM, 384-d); color = shard from 32-cluster spherical k-means",
           "fields": ["x", "y", "z", "shard", "isNew(1)/query(2)", "role: 1 = true top-10 of the example query, 2 = the query"], "points": pts}, open("E:/DistributedDatabaseProject/video/film/src/data/cloud.json", "w"))
print("points", len(pts))

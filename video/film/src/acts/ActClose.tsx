// Act 7 — Takeaway: Priyanka's one-sentence prompt, conclusion + contributions, future work, thanks,
// APA references (12, verified), and credits (synthetic voices + AI assistance disclosed).
import React from "react";
import { AbsoluteFill, useCurrentFrame, staticFile, Img } from "remotion";
import { Stage, orbitCam } from "../world/Stage";
import { Library } from "../world/Library";
import { T } from "../qa";
import { C, FPS } from "../theme";
import { cue, scene, TOTAL_S } from "../timeline";
import { camAt, prog, vis, E } from "../anim";
import { Shelf } from "../sticky";
import { IconTiles } from "../icons";
import { Layers, Boxes, Network, Zap, Hourglass } from "lucide-react";

const REFS = [
  "Baranchuk, D., Douze, M., Upadhyay, Y., & Yalniz, I. Z. (2023). DeDrift: Robust similarity search under content drift. In Proceedings of the IEEE/CVF International Conference on Computer Vision (pp. 10992–11001). https://doi.org/10.1109/ICCV51070.2023.01012",
  "Douze, M., Guzhva, A., Deng, C., Johnson, J., Szilvasy, G., Mazaré, P.-E., Lomeli, M., Hosseini, L., & Jégou, H. (2024). The Faiss library (arXiv:2401.08281). arXiv. https://doi.org/10.48550/arXiv.2401.08281",
  "Gao, J., & Long, C. (2024). RaBitQ: Quantizing high-dimensional vectors with a theoretical error bound for approximate nearest neighbor search. Proceedings of the ACM on Management of Data, 2(3), Article 167. https://doi.org/10.1145/3654970",
  "Gottesbüren, L., Dhulipala, L., Jayaram, R., & Łącki, J. (2025). Unleashing graph partitioning for large-scale nearest neighbor search. Proceedings of the VLDB Endowment, 18(6), 1649–1662. https://doi.org/10.14778/3725688.3725696",
  "Malkov, Y. A., & Yashunin, D. A. (2020). Efficient and robust approximate nearest neighbor search using hierarchical navigable small world graphs. IEEE Transactions on Pattern Analysis and Machine Intelligence, 42(4), 824–836. https://doi.org/10.1109/TPAMI.2018.2889473",
  "Nguyen, T., Rosenberg, M., Song, X., Gao, J., Tiwary, S., Majumder, R., & Deng, L. (2016). MS MARCO: A human generated machine reading comprehension dataset. CEUR Workshop Proceedings, 1773. https://ceur-ws.org/Vol-1773/CoCoNIPS_2016_paper9.pdf",
  "Reimers, N., & Gurevych, I. (2019). Sentence-BERT: Sentence embeddings using Siamese BERT-networks. In Proceedings of EMNLP-IJCNLP 2019 (pp. 3982–3992). https://doi.org/10.18653/v1/D19-1410",
  "Shokouhi, M., Baillie, M., & Azzopardi, L. (2007). Updating collection representations for federated search. In Proceedings of the 30th ACM SIGIR Conference (pp. 511–518). https://doi.org/10.1145/1277741.1277829",
  "Si, L., & Callan, J. (2003). Relevant document distribution estimation method for resource selection. In Proceedings of the 26th ACM SIGIR Conference (pp. 298–305). https://doi.org/10.1145/860435.860490",
  "Simhadri, H. V., Aumüller, M., Ingber, A., Douze, M., Williams, G., Manohar, M. D., et al. (2024). Results of the Big ANN: NeurIPS'23 competition (arXiv:2409.17424). arXiv. https://doi.org/10.48550/arXiv.2409.17424",
  "Xu, Y., Liang, H., Li, J., Xu, S., Chen, Q., Zhang, Q., Li, C., Yang, Z., Yang, F., Yang, Y., Cheng, P., & Yang, M. (2023). SPFresh: Incremental in-place update for billion-scale vector search. In Proceedings of SOSP '23 (pp. 545–561). https://doi.org/10.1145/3600006.3613166",
  "Zeng, X., Deng, L., Chen, P., Chen, X., Su, H., & Zheng, K. (2025). LIRA: A learning-based query-aware partition framework for large-scale ANN search. In Proceedings of the ACM Web Conference 2025 (pp. 2729–2741). https://doi.org/10.1145/3696410.3714633",
];

export const ActClose: React.FC<{ t0?: number }> = ({ t0 = 0 }) => {
  const t = useCurrentFrame() / FPS + t0;
  const sE = scene("cameo_end"), sC = scene("conclusion"), sF = scene("future"), sT = scene("thanks");
  const refStart = scene("kumar_bye").end + 0.3, credStart = TOTAL_S - 4.2;
  const cam = camAt([
    { t: sE.start, cam: orbitCam(0.6, 22, 12, [0, 0.8, 0], 34) },
    { t: sC.start, cam: orbitCam(1.4, 17, 7.5, [0, 1.0, 0], 34), d: 8 },
    { t: sF.start, cam: orbitCam(2.2, 26, 15, [0, 0.6, 0], 34), d: 8 },
  ], t);
  const tags = Array.from({ length: 10 }, (_, k) => ({ room: [17, 9, 12, 30, 31, 3, 22, 26, 14, 6][k], p: ((t - sC.start) * 0.35 + k * 0.1) % 1 }));
  const worldO = vis(t, sE.start, refStart, 0.6, 0.8);
  return (
    <AbsoluteFill style={{ background: "#0E0F12" }}>
      <AbsoluteFill style={{ opacity: worldO }}>
        <Stage cam={cam} focus={[0, 1, 0]}>
          <Library cardsVisible={1} litRooms={{ 17: 1, 9: 0.8, 12: 0.8, 30: 1, 31: 1 }} newCubes={{ 17: 8, 30: 3, 31: 6 }} tags={t > sC.start ? tags : []} />
        </Stage>
        <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(14,15,18,0.92) 0%, rgba(14,15,18,0.55) 55%, rgba(14,15,18,0.1) 100%)" }} />
      </AbsoluteFill>
      <Conclusion t={t} a={sC.start} b={sF.start - 0.1} />
      <Future t={t} a={sF.start} b={sT.start} />
      <Thanks t={t} a={sT.start} b={refStart} />
      <References t={t} a={refStart} b={credStart} />
      <Credits t={t} a={credStart} b={TOTAL_S} />
    </AbsoluteFill>
  );
};

const Conclusion: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("conclusion", p, n);
  const tCheap = c("Cheap pointers"), tLib = c("Back in our library"), tContrib = c("This project contributes");
  const items = ["sketch-triggered search + two hybrids", "a fair test in 14 scenarios", "a map of where sketches pay off, and where not"];
  return (
    <div style={{ position: "absolute", left: 192, top: 118, width: 1464, opacity: o, background: "rgba(10,11,14,0.84)", borderRadius: 24, padding: "28px 36px" }}>
      <T id="cl-s" role="label" mono style={{ color: C.amber, letterSpacing: 2 }}>IN ONE SENTENCE</T>
      <div style={{ display: "flex", gap: 40, alignItems: "center", marginTop: 10 }}>
        <div style={{ width: 960 }}>
          <T id="cl-1" role="title" style={{ color: "#F7F3EA", fontWeight: 760, fontStretch: "112%", fontSize: 76, lineHeight: 1.05, opacity: prog(t, tCheap - 0.15, 0.5),
            transform: `translateY(${(1 - prog(t, tCheap - 0.15, 0.6)) * 16}px)` }}>
            <span style={{ color: C.orange }}>Cheap pointers</span> usually beat exact notes.
          </T>
          <T id="cl-2" role="body" style={{ color: "#D9D3C7", marginTop: 18, opacity: prog(t, tLib, 0.5) * (1 - prog(t, tContrib - 0.3, 0.5)) }}>
            Back in our library: a sticky note on each new book beats rewriting every room's note.
          </T>
        </div>
        <div style={{ opacity: prog(t, tLib - 0.2, 0.5) }}>
          <Shelf mode="sticky" w={420} pIn={1} pNew={1} pSticky={prog(t, tLib + 0.2, 1.4)} />
        </div>
      </div>
      <div style={{ marginTop: 6, opacity: prog(t, tContrib - 0.2, 0.5), height: 230 * prog(t, tContrib - 0.4, 0.7), overflow: "hidden" }}>
        <T id="cl-c" role="label" mono style={{ color: C.amber }}>CONTRIBUTIONS</T>
        {items.map((it, i) => (
          <div key={it} style={{ display: "flex", gap: 18, marginTop: 12, opacity: prog(t, tContrib + 0.4 + i * 1.3, 0.4) }}>
            <T id={`cl-n${i}`} role="body" mono style={{ color: C.orange, width: 60 }}>{`0${i + 1}`}</T>
            <T id={`cl-i${i}`} role="body" style={{ color: "#F4EFE6" }}>{it}</T>
          </div>
        ))}
      </div>
    </div>
  );
};

const Future: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.4);
  if (o <= 0) return null;
  const c = (p: string, n = 0) => cue("future", p, n);
  return (
    <div style={{ position: "absolute", left: 192, top: 150, width: 1536, opacity: o, background: "rgba(10,11,14,0.84)", borderRadius: 26, padding: "28px 30px 30px" }}>
      <T id="fu-h" role="title" style={{ color: "#F7F3EA", fontWeight: 760, fontStretch: "110%", marginBottom: 22 }}>What's next</T>
      <IconTiles t={t} dark w={276} gap={20} tiles={[
        { id: "f1", Icon: Layers, label: "More new data", sub: "per round", at: c("more") },
        { id: "f2", Icon: Boxes, label: "More shards, datasets", at: c("more", 1) },
        { id: "f3", Icon: Network, label: "Real network delay", at: c("real"), color: C.teal },
        { id: "f4", Icon: Zap, label: "Faster sketch scans", at: c("faster"), color: C.amber },
        { id: "f5", Icon: Hourglass, label: "Sketches that expire", at: c("sketches"), color: C.amber },
      ]} />
    </div>
  );
};

const Thanks: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.5, 0.5);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 192, top: 300, width: 1536, opacity: o }}>
      <T id="th-1" role="title" style={{ color: "#F7F3EA", fontWeight: 780, fontStretch: "118%", fontSize: 120 }}>Thank you.</T>
      <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 30 }}>
        <Img src={staticFile("logos/utpb_white_t.png")} style={{ height: 80 }} />
        <T id="th-2" role="body" style={{ color: "#D9D3C7" }}>Panhapiseth (Bryan) Lim · lim_p65274@utpb.edu</T>
      </div>
      <T id="th-3" role="label" mono style={{ color: "#A9A398", marginTop: 26 }}>references and credits follow · pause to read</T>
    </div>
  );
};

const References: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.4, 0.4);
  if (o <= 0) return null;
  const per = (b - a) / 4, page = Math.min(3, Math.floor((t - a) / per));
  const refs = REFS.slice(page * 3, page * 3 + 3);
  const po = vis(t, a + page * per, a + (page + 1) * per, 0.3, 0.3);
  return (
    <AbsoluteFill style={{ background: "#F3EEE4", opacity: o }}>
      <div style={{ position: "absolute", left: 192, top: 110, width: 1536 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <T id="rf-h" role="title" style={{ color: C.ink, fontWeight: 760, fontStretch: "110%" }}>References</T>
          <T id="rf-p" role="label" mono style={{ color: "#6B665C" }}>APA 7 · {page + 1} / 4</T>
        </div>
        <div style={{ opacity: po, marginTop: 24 }}>
          {refs.map((r, i) => (
            <T key={i} id={`rf-${page}-${i}`} role="ref" style={{ color: C.ink, fontSize: 36, lineHeight: 1.3, marginBottom: 26, paddingLeft: 44, textIndent: -44 }}>{r}</T>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Credits: React.FC<{ t: number; a: number; b: number }> = ({ t, a, b }) => {
  const o = vis(t, a, b, 0.4, 0.6);
  if (o <= 0) return null;
  const lines = [
    ["Narration", "synthetic voice clones (Fish Audio) of Panhapiseth Lim and Dr. Priyanka Kumar"],
    ["AI assistance (from the paper)", "Gemini drafted the original simulator and analysis code; Claude designed and implemented STS, ran the experiments, and drafted the text"],
    ["This video", "produced with AI assistance (Claude, reviewed with Codex)"],
    ["Data & tools", "MS MARCO · MiniLM · Faiss · hnswlib · Remotion · Poly Haven (CC0) · Lucide icons (ISC)"],
  ];
  return (
    <AbsoluteFill style={{ background: "#0E0F12", opacity: o }}>
      <div style={{ position: "absolute", left: 192, top: 150, width: 1536 }}>
        {lines.map(([k, v], i) => (
          <div key={k} style={{ marginBottom: 26 }}>
            <T id={`cr-k${i}`} role="label" mono style={{ color: C.amber }}>{k}</T>
            <T id={`cr-v${i}`} role="body" style={{ color: "#E9E3D8", marginTop: 6 }}>{v}</T>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

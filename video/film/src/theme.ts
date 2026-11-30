// Design system for the STS film (see RULES.md D). Two families only: Mona Sans + Martian Mono.
export const FONT = { sans: "Mona Sans", mono: "Martian Mono" };

export const C = {
  ink: "#141413",       // coordinator, primary text on light
  paper: "#F6F3EC",     // light background
  paper2: "#ECE7DC",
  charcoal: "#1B1A18",  // dark background (act 1, blueprint)
  blueprint: "#10161D",
  grid: "#24303B",
  orange: "#E35205",    // NEW passages and sketches (UTPB orange)
  amber: "#F2A65A",
  slate: "#5B6B7F",     // OLD summaries
  slateLight: "#9AA7B6",
  teal: "#1F8A84",      // gains / found
  vermilion: "#C2410C", // losses (always with hatch)
  gray: "#8C8A84",      // baselines
  white: "#FFFFFF",
};

export const W = 1920, H = 1080, FPS = 30;
// Safe areas (RULES D4)
export const SAFE = { x0: 192, x1: 1728, y0: 108, y1: 972, textMaxY: 808, capY0: 840, capY1: 972 };
export const MIN_PX = { title: 60, body: 40, label: 32, caption: 44 };

// Easing (RULES E3)
export const EASE = {
  enter: [0.22, 1, 0.36, 1] as const,
  camera: [0.65, 0, 0.35, 1] as const,
  exit: [0.55, 0, 1, 0.45] as const,
};

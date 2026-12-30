import { fits, N, range, type Point } from "./game";

// All distances are in cells, so touch and mouse use the same geometry.
const radius = 0.95;
const stickiness = 0.20;

export function createSnap(board: boolean[], id: number) {
  // The board cannot change during a drag. Cache valid anchors once.
  const valid = range(N * N).map((i) =>
    fits(board, id, i % N, Math.floor(i / N)),
  );
  let previous = -1;
  return (x: number, y: number): Point | undefined => {
    let best = -1;
    let nearest = Infinity;
    // For a radius under one cell only the four surrounding anchors matter.
    const left = Math.floor(x),
      top = Math.floor(y);
    for (let row = top; row <= top + 1; row++) {
      for (let col = left; col <= left + 1; col++) {
        if (col < 0 || col >= N || row < 0 || row >= N) continue;
        const index = row * N + col;
        if (!valid[index]) continue;
        const distance = Math.hypot(x - col, y - row);
        if (distance > radius) continue;
        const rank = distance - (index === previous ? stickiness : 0);
        if (rank < nearest) {
          nearest = rank;
          best = index;
        }
      }
    }
    previous = best;
    if (best < 0) return;
    return [best % N, Math.floor(best / N)];
  };
}

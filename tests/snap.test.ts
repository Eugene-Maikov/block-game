import { expect, test } from "vitest";
import { start, shapes, fits, range } from "../src/game";
import { createSnap } from "../src/snap";

test("a slightly misaligned square slips into the only free space", () => {
  const board = Array(100).fill(true);
  for (const i of [44, 45, 54, 55]) board[i] = false;
  const snap = createSnap(board, 9);
  expect(snap(4.64, 3.72)).toEqual([4, 4]);
  expect(snap(5, 4)).toBeUndefined();
});
test("the previous target wins small jitters but releases on a deliberate move", () => {
  const snap = createSnap(start().board, 0);
  expect(snap(3.4, 4)).toEqual([3, 4]);
  expect(snap(3.53, 4)).toEqual([3, 4]);
  expect(snap(3.6, 4)).toEqual([4, 4]);
  expect(snap(3.47, 4)).toEqual([4, 4]);
});
test("corners and distant drops never wrap around the board", () => {
  const snap = createSnap(start().board, 10);
  expect(snap(-0.58, -0.62)).toEqual([0, 0]);
  expect(snap(7.68, 7.1)).toEqual([7, 7]);
  expect(snap(-1.2, 3)).toBeUndefined();
  expect(snap(7, 8.1)).toBeUndefined();
});
test("all shapes prefer exact legal placements and reject exact collisions", () => {
  const board = range(100).map((i) => i % 13 === 0);
  for (const id of range(shapes.length)) {
    const snap = createSnap(board, id);
    for (const i of range(100)) {
      const x = i % 10,
        y = Math.floor(i / 10);
      expect(snap(x, y)).toEqual(fits(board, id, x, y) ? [x, y] : undefined);
    }
  }
});

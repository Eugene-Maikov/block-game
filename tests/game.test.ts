import { expect, test } from "vitest";
import {
  deal,
  empty,
  finished,
  fits,
  move,
  range,
  shapes,
  start,
} from "../src/game";
test("19 distinct orientations", () => {
  expect(new Set(shapes.map((s) => JSON.stringify(s.cells))).size).toBe(19);
  expect(deal(() => 0)).toEqual([0, 1, 2]);
  expect(deal(() => 0.99999)).toEqual([18, 17, 16]);
});
test("outside, overlap, cancelled move", () => {
  const r = start();
  r.slots[0] = 10;
  r.board[1] = true;
  expect(fits(r.board, 10, 7, 7)).toBe(true);
  for (const [x, y] of [
    [0, 0],
    [-1, 2],
    [8, 7],
    [2, 8],
  ])
    expect(move(r, 0, [x, y])).toBeUndefined();
  expect(r.score).toBe(0);
});
test.each([0, 10, 40, 90, 160, 250, 360].map((value, n) => [n, value]))(
  "clear %i lines",
  (n, value) => {
    const r = start();
    r.slots[0] = 10;
    const rows = Math.min(3, n),
      cols = n - rows;
    for (const i of range(100)) {
      const x = i % 10,
        y = Math.floor(i / 10);
      r.board[i] = (x >= 3 && y < rows) || (y >= 3 && x < cols);
    }
    const result = move(r, 0, [0, 0])!;
    expect(result.lineCount).toBe(n);
    expect(result.round.score).toBe(9 + value);
    expect(result.cleared.length).toBe(10 * n - rows * cols);
    expect(result.round.board.filter(Boolean).length).toBe(
      (3 - rows) * (3 - cols),
    );
  },
);
test("cross, single tile from pocket", () => {
  const r = start();
  r.slots = [1, 2, 3, 0];
  r.board = range(100).map((i) => i > 0 && (i < 10 || i % 10 === 0));
  const next = move(r, 3, [0, 0])!.round;
  expect(next.score).toBe(41);
  expect(next.slots).toEqual([1, 2, 3, empty]);
  expect(next.board.some(Boolean)).toBe(false);
});
test("pocket, last tile, no swap", () => {
  const r = start();
  r.slots = [empty, 10, empty, empty];
  const next = move(r, 1, "pocket", () => 0)!.round;
  expect(next.slots).toEqual([0, 1, 2, 10]);
  expect(next.score).toBe(0);
  expect(move(next, 0, "pocket")).toBeUndefined();
  expect(move(next, 3, [5, 5])!.round.score).toBe(9);
});
test.each([
  [[1, -1, -1, -1], false],
  [[1, 2, -1, -1], true],
  [[1, 2, 3, -1], true],
  [[1, 2, 3, 0], false],
  [[1, 2, 3, 4], true],
] as [number[], boolean][])("no adjacent room %j", (slots, over) => {
  const r = start();
  r.slots = slots;
  r.board = range(100).map((i) => i % 11 !== 0);
  expect(finished(r)).toBe(over);
});

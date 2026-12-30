export const N = 10;
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export type Point = [number, number];
export interface Shape {
  cells: Point[];
  w: number;
  h: number;
}
function shape(cells: Point[]): Shape {
  return {
    cells,
    w: 1 + Math.max(...cells.map((p) => p[0])),
    h: 1 + Math.max(...cells.map((p) => p[1])),
  };
}
function square(n: number) {
  return shape(range(n * n).map((i) => [i % n, Math.floor(i / n)]));
}
function corners(n: number) {
  return range(4).map((i) =>
    shape(
      square(n).cells.filter(
        ([x, y]) =>
          x === (i % 2) * (n - 1) || y === Math.floor(i / 2) * (n - 1),
      ),
    ),
  );
}
export const shapes = [
  square(1),
  ...[2, 3, 4, 5].flatMap((n) => [
    shape(range(n).map((x) => [x, 0])),
    shape(range(n).map((y) => [0, y])),
  ]),
  square(2),
  square(3),
  ...corners(2),
  ...corners(3),
];
export function deal(random = Math.random) {
  const pool = range(shapes.length);
  return range(3).map(
    () => pool.splice(Math.floor(random() * pool.length), 1)[0],
  );
}
// Slots 0–2 form the tray. Slot 3 is the pocket.
export const empty = -1,
  pocket = 3;
export type Round = { board: boolean[]; slots: number[]; score: number };
export function start(): Round {
  return {
    board: Array<boolean>(100).fill(false),
    slots: [...deal(), empty],
    score: 0,
  };
}
export function fits(board: boolean[], id: number, x: number, y: number) {
  const s = shapes[id];
  return (
    !!s &&
    x >= 0 &&
    y >= 0 &&
    x + s.w <= N &&
    y + s.h <= N &&
    s.cells.every(([dx, dy]) => !board[(y + dy) * N + x + dx])
  );
}
export function playable(board: boolean[], id: number) {
  if (id === empty) return false;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) if (fits(board, id, x, y)) return true;
  return false;
}
export function finished({ board, slots }: Round) {
  if (slots.some((id) => playable(board, id))) return false;
  return !(
    slots[pocket] === empty && slots.filter((id) => id !== empty).length === 1
  );
}
const lines = range(N).flatMap((i) => [
  range(N).map((j) => i * N + j),
  range(N).map((j) => j * N + i),
]);
export const lineBonus = (count: number) => 10 * count ** 2;
export type Target = Point | "pocket";
// Shared by hover and release. Never change the round or draw a new tray here.
export function placement(board: boolean[], id: number, [x, y]: Point) {
  if (!fits(board, id, x, y)) return;
  const added = shapes[id].cells.map(([dx, dy]) => (y + dy) * N + x + dx);
  const full = lines.filter((line) =>
    line.every((i) => board[i] || added.includes(i)),
  );
  return {
    added,
    cleared: [...new Set(full.flat())],
    lineCount: full.length,
  };
}

export function move(
  r: Round,
  slot: number,
  target: Target,
  random = Math.random,
) {
  const id = r.slots[slot];
  if (!shapes[id]) return;
  const slots = r.slots.slice();
  const board = r.board.slice();
  let added: number[] = [],
    cleared: number[] = [],
    lineCount = 0;
  if (target === "pocket") {
    if (slots[pocket] !== empty) return;
    slots[pocket] = id;
  } else {
    const plan = placement(board, id, target);
    if (!plan) return;
    ({ added, cleared, lineCount } = plan);
    for (const i of added) board[i] = true;
    for (const i of cleared) board[i] = false;
  }
  slots[slot] = empty;
  if (slots.slice(0, 3).every((v) => v === empty))
    slots.splice(0, 3, ...deal(random));
  const gain = added.length + lineBonus(lineCount);
  return {
    round: { board, slots, score: r.score + gain },
    added,
    cleared,
    lineCount,
  };
}

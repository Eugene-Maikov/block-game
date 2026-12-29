import { defineStore } from "pinia";
import { ref } from "vue";
import {
  start,
  move,
  finished,
  shapes,
  empty,
  type Round,
  type Target,
} from "./game";
const key = "block-game:v1";
function validScore(n: number) {
  return Number.isSafeInteger(n) && n >= 0;
}
function valid(r: Round) {
  return (
    r &&
    validScore(r.score) &&
    Array.isArray(r.board) &&
    r.board.length === 100 &&
    r.board.every((x) => typeof x === "boolean") &&
    Array.isArray(r.slots) &&
    r.slots.length === 4 &&
    r.slots.every((x) => Number.isInteger(x) && (x === empty || !!shapes[x])) &&
    r.slots.slice(0, 3).some((x) => x !== empty) &&
    !finished(r)
  );
}
export const useGame = defineStore("game", () => {
  const best = ref(0),
    round = ref<Round | null>(null),
    unavailable = ref(false);
  try {
    const data = JSON.parse(localStorage.getItem(key) || "{}");
    if (validScore(data.best)) best.value = data.best;
    if (valid(data.round)) round.value = data.round;
  } catch {
    unavailable.value = true;
  }
  function save() {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ best: best.value, round: round.value }),
      );
      unavailable.value = false;
    } catch {
      unavailable.value = true;
    }
  }
  function restart() {
    round.value = start();
    save();
  }
  function play(slot: number, target: Target) {
    if (!round.value) return;
    const result = move(round.value, slot, target);
    if (!result) return;
    best.value = Math.max(best.value, result.round.score);
    round.value = finished(result.round) ? null : result.round;
    save();
    return result;
  }
  return { best, round, unavailable, play, restart };
});

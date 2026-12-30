<script setup lang="ts">
import { computed, ref, shallowRef, onUnmounted, watch } from "vue";
import { useGame } from "./store";
import {
  lineBonus,
  placement,
  N,
  shapes,
  pocket,
  playable,
  empty,
  type Target,
  type Round,
} from "./game";
import { createSnap } from "./snap";
import Piece from "./Piece.vue";

const game = useGame();
const menu = ref(true),
  confirming = ref(false),
  ended = shallowRef<Round | null>(null);
const current = computed(() => game.round || ended.value);
const board = ref<HTMLElement>(),
  tray = ref<HTMLElement>();
const available = computed(() =>
  current.value?.slots.map((id) => playable(current.value!.board, id)),
);
const score = ref(0);
let raf = 0;
watch(
  () => current.value?.score ?? 0,
  (n) => {
    cancelAnimationFrame(raf);
    const old = score.value,
      start = performance.now();
    if (n <= old) {
      score.value = n;
      return;
    }
    function count(now: number) {
      const t = Math.min(1, (now - start) / 240);
      score.value = Math.round(old + (n - old) * t);
      if (t < 1) raf = requestAnimationFrame(count);
    }
    raf = requestAnimationFrame(count);
  },
  { immediate: true },
);

const landed = ref<number[]>([]),
  gone = ref<number[]>([]);
const combo = ref(0);
let comboTimer = 0;
function resetCombo() {
  clearTimeout(comboTimer);
  combo.value = 0;
}
let timer = 0;
function resetEffects() {
  clearTimeout(timer);
  landed.value = [];
  gone.value = [];
}
function restart() {
  resetCombo();
  resetEffects();
  game.restart();
  ended.value = null;
  menu.value = false;
  confirming.value = false;
}
type Drag = {
  snap: ReturnType<typeof createSnap>;
  fromX: number;
  fromY: number;
  pointer: number;
  slot: number;
  id: number;
  size: number;
  x: number;
  y: number;
  target?: Target;
  bounds: DOMRect;
  bag: DOMRect;
  origin: DOMRect;
};
const drag = shallowRef<Drag>();
// Coordinates live inside a shallow ref. Only picking up and dropping
// a piece should invalidate the Vue component.
const ghost = ref<HTMLElement>();
let pendingFrame = 0;
let previousTarget: Target | undefined;
let hints: number[] = [];
let lines: number[] = [];
const pocketReady = ref(false);

function highlight(next: number[], previous: number[], name: string) {
  const cells = board.value?.children;
  if (!cells) return;
  for (const i of previous)
    if (!next.includes(i)) cells[i].classList.remove(name);
  for (const i of next) if (!previous.includes(i)) cells[i].classList.add(name);
}

function showTarget(target?: Target) {
  if (
    previousTarget === target ||
    (Array.isArray(target) &&
      Array.isArray(previousTarget) &&
      target[0] === previousTarget[0] &&
      target[1] === previousTarget[1])
  )
    return;
  previousTarget = target;
  pocketReady.value = target === "pocket";
  const d = drag.value;
  const plan =
    Array.isArray(target) && d && game.round
      ? placement(game.round.board, d.id, target)
      : undefined;
  const added = plan?.added ?? [],
    cleared = plan?.cleared ?? [];
  highlight(added, hints, "hint");
  highlight(cleared, lines, "line");
  hints = added;
  lines = cleared;
}
function paintDrag() {
  pendingFrame = 0;
  const d = drag.value;
  if (!d || !ghost.value) return;
  ghost.value.style.transform = "translate3d(" + d.x + "px," + d.y + "px,0)";
  showTarget(d.target);
}
function grab(e: PointerEvent, slot: number, id: number) {
  if (
    drag.value ||
    id === empty ||
    !game.round ||
    confirming.value ||
    !e.isPrimary ||
    e.button !== 0
  )
    return;
  const el = e.currentTarget as HTMLElement;
  const bounds = board.value!.getBoundingClientRect();
  el.setPointerCapture(e.pointerId);
  drag.value = {
    snap: createSnap(game.round.board.slice(), id),
    fromX: e.clientX,
    fromY: e.clientY,
    pointer: e.pointerId,
    slot,
    id,
    bounds,
    size: bounds.width / N,
    x: e.clientX,
    y: e.clientY,
    bag: tray.value!.children[pocket].getBoundingClientRect(),
    origin: el.firstElementChild!.getBoundingClientRect(),
  };
  follow(e);
}
function follow(e: PointerEvent) {
  const d = drag.value;
  if (!d || e.pointerId !== d.pointer) return;
  const { size, bounds, bag, id } = d,
    s = shapes[id];
  const x = e.clientX - (size * s.w) / 2;
  const lift =
    e.pointerType === "mouse" ? 0 : Math.min(80, Math.max(60, size * 2));
  const y = e.clientY - lift - (size * s.h) / 2;
  const col = (x - bounds.left) / size,
    row = (y - bounds.top) / size;
  const inside =
    e.clientX >= bag.left &&
    e.clientX <= bag.right &&
    e.clientY >= bag.top &&
    e.clientY <= bag.bottom;
  // A fingertip can cross the pocket while the lifted piece is on the last row.
  const overBoard =
    col >= -0.5 && row >= -0.5 && col + s.w < N + 0.5 && row + s.h < N + 0.5;
  const moved = Math.hypot(d.fromX - e.clientX, d.fromY - e.clientY) > 5;
  const overPocket = inside && !overBoard;
  // Don't pull a touch back onto the bottom row when returning to the tray.
  const inTray = !overBoard && e.clientY >= bag.top + bag.height / 2;
  const snap = moved && !overPocket && !inTray ? d.snap(col, row) : undefined;
  // Only the shadow tracks the drop target. The held piece follows the pointer.
  d.x = x;
  d.y = y;
  d.target = moved && overPocket ? "pocket" : snap;
  if (!pendingFrame) pendingFrame = requestAnimationFrame(paintDrag);
}
function release(e: PointerEvent) {
  if (drag.value?.pointer !== e.pointerId) return;
  follow(e);
  const d = drag.value;
  const result = d.target && game.play(d.slot, d.target);
  cancel();
  if (!result) {
    const el = tray.value?.children[d.slot]?.firstElementChild;
    if (el) {
      const { w, h } = shapes[d.id],
        o = d.origin;
      const dx = d.x + (w * d.size - o.width) / 2 - o.left,
        dy = d.y + (h * d.size - o.height) / 2 - o.top;
      el.animate(
        [
          {
            transform:
              "translate(" +
              dx +
              "px," +
              dy +
              "px) scale(" +
              (w * d.size) / o.width +
              ")",
          },
          { transform: "none" },
        ],
        { duration: 145, easing: "ease-out" },
      );
    }
    return;
  }
  resetEffects();
  resetCombo();
  if (result.lineCount >= 2) {
    combo.value = result.lineCount;
    comboTimer = window.setTimeout(resetCombo, 1100);
  }
  landed.value = result.added;
  gone.value = result.cleared;
  timer = window.setTimeout(resetEffects, 290);
  if (!game.round) ended.value = result.round;
}
function cancel() {
  cancelAnimationFrame(pendingFrame);
  pendingFrame = 0;
  showTarget();
  drag.value = undefined;
}
window.addEventListener("blur", cancel);
window.addEventListener("resize", cancel);
onUnmounted(() => {
  window.removeEventListener("blur", cancel);
  window.removeEventListener("resize", cancel);
  cancel();
  resetEffects();
  resetCombo();
  cancelAnimationFrame(raf);
});
</script>

<template>
  <svg width="0" height="0" style="position: absolute" aria-hidden="true">
    <symbol id="cup" viewBox="0 0 24 24">
      <path
        d="M6 3H2v3c0 4 3 6 6 6m10-9h4v3c0 4-3 6-6 6M12 15v5m-5 1h10"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
      <path d="M5 2h14c0 10-2 14-7 14S5 12 5 2Z" />
    </symbol>
  </svg>
  <main :class="{ playing: !menu }">
    <section v-if="menu" class="menu">
      <img src="/mark.svg" alt="" draggable="false" />
      <h1>Block<span>Game</span></h1>
      <div class="record" aria-label="Рекорд">
        <svg><use href="#cup" /></svg>{{ game.best }}
      </div>
      <div class="actions">
        <button
          class="primary"
          @click="game.round ? (menu = false) : restart()"
        >
          <svg viewBox="0 0 24 24">
            <path d="M5 4Q5 1 8 3L21 11Q23 12 21 14L8 22Q5 23 5 20Z" /></svg
          >{{ game.round ? "Продолжить" : "Играть" }}
        </button>
        <button v-if="game.round" @click="confirming = true">Новая игра</button>
      </div>
    </section>
    <section v-else-if="current" class="game">
      <header>
        <div class="record" aria-label="Рекорд">
          <svg><use href="#cup" /></svg>{{ game.best }}
        </div>
        <strong aria-label="Счёт">{{ score }}</strong>
        <button
          class="reset"
          aria-label="Начать сначала"
          :disabled="!!drag"
          @click="confirming = true"
        >
          <svg viewBox="0 0 24 24">
            <path
              d="M4 10a8 8 0 1 1 1 7M4 4v6h6"
              fill="none"
              stroke="currentColor"
              stroke-width="2.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </header>
      <div class="frame">
        <div ref="board" class="board" aria-label="Поле 10 на 10">
          <div v-for="(filled, i) in current.board" :key="i" class="cell">
            <i
              v-if="filled || gone.includes(i)"
              class="block"
              :class="{ land: landed.includes(i), gone: gone.includes(i) }"
            />
          </div>
        </div>
        <div
          v-if="combo && !ended"
          :key="current.score"
          class="combo"
          role="status"
        >
          Комбо ×{{ combo }} <span>+{{ lineBonus(combo) }}</span>
        </div>
      </div>
      <div ref="tray" class="tray">
        <div
          v-for="(id, i) in current.slots"
          :key="i"
          class="slot"
          :class="{
            pocket: i === pocket,
            ready: i === pocket && id === empty && pocketReady,
            dim: !available?.[i],
            held: drag?.slot === i,
          }"
          @pointerdown="grab($event, i, id)"
          @pointermove="follow"
          @pointerup="release"
          @pointercancel="cancel"
          @lostpointercapture="cancel"
        >
          <Piece v-if="id !== empty" :key="id" :id="id" />
          <svg v-else-if="i === pocket" class="stash" viewBox="0 0 24 24">
            <path
              d="M12 3v11m-4-4 4 4 4-4M4 14v4q0 2 2 2h12q2 0 2-2v-4"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linejoin="round"
              stroke-linecap="round"
            />
          </svg>
        </div>
      </div>
    </section>
    <div
      v-if="drag"
      ref="ghost"
      class="ghost"
      :style="{
        '--unit': drag.size + 'px',
      }"
    >
      <Piece :id="drag.id" />
    </div>
    <div
      v-if="confirming || ended"
      class="veil"
      @click.self="confirming = false"
    >
      <section role="dialog" aria-modal="true" class="dialog">
        <template v-if="confirming">
          <h2>Начать сначала?</h2>
          <button class="primary" @click="restart">Начать</button>
          <button @click="confirming = false">Отмена</button>
        </template>
        <template v-else-if="ended">
          <h2>Игра окончена</h2>
          <strong>{{ ended.score }}</strong>
          <div v-if="combo" role="status">
            Комбо ×{{ combo }} · +{{ lineBonus(combo) }}
          </div>
          <div class="record">
            <svg><use href="#cup" /></svg>Рекорд {{ game.best }}
          </div>
          <button class="primary" @click="restart">Начать сначала</button>
          <button
            @click="
              menu = true;
              ended = null;
            "
          >
            Главное меню
          </button>
        </template>
      </section>
    </div>
    <small v-if="game.unavailable">Сохранение недоступно</small>
  </main>
</template>

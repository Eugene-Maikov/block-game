import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import "./style.scss";
createApp(App).use(createPinia()).mount("#app");

// Optional on-device probe. Keep the counter outside the game render tree.
if (new URLSearchParams(location.search).get("fps") === "1") {
  const counter = document.createElement("output");
  counter.style.cssText =
    "position:fixed;top:env(safe-area-inset-top,0);left:0;z-index:10;background:#211005de;color:#ffe3ad;padding:3px 8px;font:13px monospace;pointer-events:none";
  document.body.append(counter);
  let start = performance.now();
  let frames = 0;
  let moves = 0;
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.buttons && event.isPrimary) moves++;
    },
    { passive: true },
  );
  function measure(now: number) {
    frames++;
    const elapsed = now - start;
    if (elapsed >= 1000) {
      const rate = (count: number) => Math.round((1000 * count) / elapsed);
      counter.textContent =
        elapsed > 1500
          ? ""
          : rate(frames) + " FPS · " + rate(moves) + " движ./с";
      start = now;
      frames = moves = 0;
    }
    requestAnimationFrame(measure);
  }
  requestAnimationFrame(measure);
}

import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "script",
      workbox: { globPatterns: ["**/*.{js,css,html,png,svg,webmanifest}"] },
      manifest: {
        name: "BlockGame",
        short_name: "BlockGame",
        lang: "ru",
        start_url: "/",
        display: "standalone",
        background_color: "#fff2db",
        theme_color: "#fff2db",
        icons: [192, 512].map((n) => ({
          src: "/icon-" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
    }),
  ],
});

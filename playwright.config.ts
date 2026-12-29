import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://127.0.0.1:4187" },
  webServer: {
    command: "pnpm preview --host 127.0.0.1 --port 4187 --strictPort",
    port: 4187,
  },
  projects: [
    { name: "webkit", use: { ...devices["iPhone 13"] } },
    { name: "chrome", use: { ...devices["Pixel 5"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
});

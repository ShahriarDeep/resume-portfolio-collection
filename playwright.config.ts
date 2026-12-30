import { defineConfig } from "@playwright/test";
export default defineConfig({
  use: { channel: process.env.CI ? "chrome" : undefined, baseURL: "http://localhost:3000" },
  webServer: { command: "npm start", url: "http://localhost:3000" },
});

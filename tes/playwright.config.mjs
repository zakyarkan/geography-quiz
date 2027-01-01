import { defineConfig } from "@playwright/test";

const LAMA = !!process.env.LAMA;
const PORT = LAMA ? 4174 : 4173;

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.mjs",
  outputDir: "layar/hasil",
  fullyParallel: true,
  workers: 3,
  timeout: 90_000,
  // tes bertanda @baru hanya berlaku untuk tampilan baru (globe, ukuran layar, aksesibilitas, font)
  grepInvert: LAMA ? /@baru/ : undefined,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    serviceWorkers: "block",
    trace: "off",
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: "node server.mjs",
    port: PORT,
    reuseExistingServer: true,
    env: { PORT: String(PORT), REF: LAMA ? process.env.REF || "8d26804" : "" },
  },
});

import { defineConfig, devices } from "@playwright/test"
import { existsSync } from "node:fs"
import path from "node:path"

const apiDirectory = path.resolve(__dirname, "..", "..", "..", "ddj_api-main", "ddj_api-main", "ddj_api-main")
const localPython = path.join(apiDirectory, ".venv", "Scripts", "python.exe")
const python = process.env.DDJ_PYTHON ?? (existsSync(localPython)
  ? localPython
  : path.join(apiDirectory, "venv", "Scripts", "python.exe"))

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 300_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "artifacts/playwright-report", open: "never" }]],
  outputDir: "artifacts/playwright-results",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: [
    {
      url: "http://localhost:3000/",
      command: "npm run dev -- --webpack --hostname 127.0.0.1 --port 3000",
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      cwd: apiDirectory,
      url: "http://127.0.0.1:8001/",
      command: `"${python}" -m tests.playwright_server`,
      env: { ALLOWED_ORIGINS: "http://localhost:3000" },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "pipe",
      stderr: "pipe",
    },
  ],
})

import { defineConfig } from "@playwright/test";

// Both designs of the app behind the real web server, at the real address. The publish workflow starts the
// server and tells the machine that this address is its own, so no test ever talks to the live site.
export default defineConfig({
  testDir: ".",
  outputDir: "../.results",
  fullyParallel: true,
  workers: 4,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["line"], ["json", { outputFile: "../.report/both.json" }]],
  use: {
    baseURL: process.env.SITE_URL,
    channel: "chrome",
    locale: "en-US",
    timezoneId: "UTC",
    actionTimeout: 20_000,
    ignoreHTTPSErrors: true,
    serviceWorkers: "block",
    screenshot: "only-on-failure",
    launchOptions: { args: ["--host-resolver-rules=MAP *.deadlymind.com 127.0.0.1:443", "--ignore-certificate-errors", "--enable-unsafe-swiftshader"] },
  },
});

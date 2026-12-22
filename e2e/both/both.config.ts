import { defineConfig } from "@playwright/test";

// Both designs of the app behind the real web server, at the real address: the browser is told that
// deadlymind.com lives on this machine. The publish workflow starts the server.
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
    launchOptions: { args: ["--host-resolver-rules=MAP *.deadlymind.com 127.0.0.1:8443", "--ignore-certificate-errors", "--enable-unsafe-swiftshader"] },
  },
});

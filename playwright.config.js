const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:43219",
    headless: true,
  },
  webServer: {
    command: "python3 -m http.server 43219",
    port: 43219,
    reuseExistingServer: false,
  },
});

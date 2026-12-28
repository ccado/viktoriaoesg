module.exports = {
  testDir: 'tests',
  testMatch: '*.spec.js',
  timeout: 20000,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:8321/',
    launchOptions: process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {}
  },
  webServer: { command: 'node tests/server.js', url: 'http://127.0.0.1:8321/index.html', reuseExistingServer: false }
};

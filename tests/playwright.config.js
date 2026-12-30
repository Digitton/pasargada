import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30000,
  expect: {
    timeout: 10000
  },
  use: {
    baseURL: 'http://localhost:4173/pasargada/',
    channel: process.env.CI ? undefined : 'chrome',
    locale: 'pt-BR'
  },
  webServer: {
    command: 'node server/serve.mjs',
    url: 'http://localhost:4173/pasargada/index.html',
    reuseExistingServer: false,
    timeout: 15000
  },
  outputDir: 'output/artifacts',
  reporter: [
    ['list'],
    ['json', { outputFile: 'output/resultados.json' }],
    ['html', { outputFolder: 'output/relatorio-html', open: 'never' }]
  ]
});

import { defineConfig, devices } from '@playwright/test'
/** Exercise the shipped static build, including lazy renderer and compiler/font chunks. */
export default defineConfig({
  testDir: './e2e',
  testMatch: [
    'motion-studio.spec.ts',
    'layers.spec.ts',
    'exposures.spec.ts',
    'path-studio.spec.ts',
    'swim.spec.ts',
    'secondary.spec.ts',
    'dynamics.spec.ts',
    'inbetweens.spec.ts',
    'model-sheet.spec.ts',
    'face-panel.spec.ts',
    'dialogue.spec.ts',
    'body.spec.ts',
    'paint-order.spec.ts',
    'spatial.spec.ts',
    'spatial-editor.spec.ts',
    'turn.spec.ts',
    'hybrid.spec.ts',
    'series.spec.ts',
    'catch.spec.ts',
    'blender.spec.ts',
    'transitions.spec.ts',
    'storyboard.spec.ts',
  ],
  fullyParallel: false,
  use: { baseURL: 'http://localhost:5191', headless: true },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command:
      'npx vite preview --config web/studio.vite.config.ts --port 5191 --strictPort',
    url: 'http://localhost:5191/studio.html',
    reuseExistingServer: false,
    timeout: 30000,
  },
})

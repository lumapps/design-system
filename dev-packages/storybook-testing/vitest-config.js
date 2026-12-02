import { defineConfig, mergeConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { storybookVis } from 'storybook-addon-vis/vitest-plugin';
import path from 'node:path';

// When SNAPSHOT_ONLY is set, only include stories with the 'snapshot' tag (skip play-test-only stories).
const snapshotOnly = !!process.env.SNAPSHOT_ONLY;
const tags = snapshotOnly ? { include: ['snapshot'] } : undefined;

// Forward IMAGE_SNAPSHOT env flag to the browser context via Vite's define.
const imageSnapshot = !!process.env.IMAGE_SNAPSHOT;

// Screenshot scale factor (e.g. SCREENSHOT_SCALE=2 for @2x screenshots). Defaults to 1x.
const deviceScaleFactor = Number(process.env.SCREENSHOT_SCALE) || 1;

/**
 * Story viewport size, in CSS pixels.
 *
 * Applied both to the vitest tester iframe (`browser.viewport`) and to the Playwright page
 * (`contextOptions.viewport`): vitest shrinks the iframe with a CSS `transform: scale()` to fit it
 * inside the page, so a page smaller than the iframe silently downscales every screenshot (a
 * 1200x900 iframe in Playwright's default 1280x720 page gives scale 0.8). Keeping both equal
 * guarantees scale 1, so screenshot pixels = CSS pixels x deviceScaleFactor.
 */
const viewport = { width: 1200, height: 900 };

/**
 * Create a vitest config for storybook browser testing with visual snapshots.
 *
 * @param {object} options
 * @param {string} options.name - Vitest project name (e.g. '@lumx/react storybook')
 * @param {string} options.configDir - Path to the .storybook directory
 * @param {import('vitest/config').UserConfig} options.viteConfig - Base vite config to merge with
 */
export function createStorybookVitestConfig(options) {
    const { name, configDir, viteConfig } = options;
    return mergeConfig(
        viteConfig,
        defineConfig({
            define: {
                'process.env.IMAGE_SNAPSHOT': JSON.stringify(imageSnapshot),
                'process.env.SCREENSHOT_SCALE': JSON.stringify(deviceScaleFactor),
            },
            plugins: [
                /** Load stories as tests */
                storybookTest({ configDir, tags }),
                /** Add storybook visual testing */
                storybookVis({ snapshotKey: `@${deviceScaleFactor}x` }),
            ],
            test: {
                name,
                passWithNoTests: true,
                root: path.join(configDir, '..'),
                // @storybook/addon-vitest sets allowWrite to false when not set, which blocks the screenshot writes.
                api: { allowWrite: true },
                browser: {
                    enabled: true,
                    api: { allowWrite: true },
                    provider: playwright({
                        contextOptions: {
                            // Reduce animations (not great in screenshots)
                            reducedMotion: 'reduce',
                            deviceScaleFactor,
                            viewport,
                        },
                    }),
                    viewport,
                    headless: true,
                    instances: [{ browser: 'chromium' }],
                },
                setupFiles: [path.join(configDir, 'vitest.setup.ts')],
            },
        }),
    );
}

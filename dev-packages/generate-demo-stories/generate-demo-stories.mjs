// Generate Storybook story files from site-demo component and utility demos.
//
// Globs content/product/*/*/{react,vue}/*.{tsx,vue} to find all demos
// and generates corresponding .stories.tsx files in lumx-react and lumx-vue.
//
// Usage: node dev-packages/generate-demo-stories/generate-demo-stories.mjs [--react] [--vue]
//   --react  Generate only React stories
//   --vue    Generate only Vue stories
//   (default: generate both)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { globSync } from 'glob';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const CONTENT_DIR = path.join(REPO_ROOT, 'packages/site-demo/content/product');
const REACT_OUTPUT_DIR = path.resolve(REPO_ROOT, 'packages/lumx-react/src/stories/demos-generated');
const VUE_OUTPUT_DIR = path.resolve(REPO_ROOT, 'packages/lumx-vue/src/stories/demos-generated');

/** Map content/product/ category dirs to story title prefixes.
 *  Only categories listed here are scanned for demos. */
const STORY_TITLES = {
    components: 'LumX components',
    utilities: 'utils',
};

/** Brace pattern matching the category keys */
const CATEGORIES_GLOB = `{${Object.keys(STORY_TITLES).join(',')}}`;

/**
 * Stable args injected into specific demo stories for visual-diff stability.
 * Keys are folder names (e.g. 'date-picker'), values are JS expression strings
 * that will be emitted as the `args` property of the story meta.
 */
const STABLE_STORY_ARGS = {
    'date-picker': '{ today: new Date(2025, 0, 15) }',
};

/**
 * Convert a kebab-case demo file name to a PascalCase story name.
 * E.g. "high-emphasis" -> "HighEmphasis"
 * @param {string} name
 * @returns {string}
 */
function toPascalCase(name) {
    return name.replace(/(^|-)([a-z])/g, (_, _sep, char) => char.toUpperCase());
}

/**
 * Scan for all demo files for a given framework using a single glob,
 * then group them by category + folder.
 *
 * @param {'react' | 'vue'} fw
 * @param {string} ext - file extension including dot (e.g. '.tsx' or '.vue')
 * @returns {Map<string, { folder: string, sourceDir: string, storyTitle: string, demos: { name: string, storyName: string }[] }>}
 */
function scanDemos(fw, ext) {
    const pattern = `${CATEGORIES_GLOB}/*/${fw}/*${ext}`;
    const files = globSync(pattern, { cwd: CONTENT_DIR }).sort((a, b) => a.localeCompare(b, 'en'));

    // Group files by category/folder
    /** @type {Map<string, { folder: string, sourceDir: string, storyTitle: string, demos: { name: string, storyName: string }[] }>} */
    const groups = new Map();

    for (const file of files) {
        // file looks like: "components/thumbnail/react/sizes.tsx"
        const match = file.match(/^([^/]+)\/([^/]+)\/[^/]+\/([^/]+)\.[^.]+$/);
        if (!match) continue;
        const [, category, folder, demoName] = match;
        const key = `${category}/${folder}`;

        if (!groups.has(key)) {
            groups.set(key, {
                folder,
                sourceDir: path.join(CONTENT_DIR, category),
                storyTitle: STORY_TITLES[category] || category,
                demos: [],
            });
        }
        groups.get(key).demos.push({ name: demoName, storyName: toPascalCase(demoName) });
    }

    // Sort demos alphabetically by name within each group
    for (const group of groups.values()) {
        group.demos.sort((a, b) => a.name.localeCompare(b.name));
    }

    return groups;
}

/** Generate stories file content */
function generateStories(folder, demos, { prefix, fw, importExt, storyTitle }) {
    const imports = [
        `import { FlexBox } from '@lumx/${fw}/components/flex-box';`,
        "import { withWrapper } from '../decorators/withWrapper';",
        ...demos.map((d) => `import ${d.storyName}Component from '${prefix}/${folder}/${fw}/${d.name}${importExt}';`),
    ];

    const stableArgs = STABLE_STORY_ARGS[folder];
    const stories = demos
        .map((d) => {
	    return `export const ${d.storyName} = { render: (args: any) => <${d.storyName}Component {...args} /> };`;
        })
        .join('\n');

    return [
        `// AUTO-GENERATED from site-demo — do not edit manually.`,
        ``,
        imports.join('\n'),
        ``,
        `export default {\n    title: '${storyTitle}/${folder}/Demos',\n    args: ${stableArgs || '{}'},\n    decorators: [withWrapper({ vAlign: 'space-evenly', hAlign: 'center', wrap: true }, FlexBox)],\n};`,
        ``,
        stories,
        ``,
    ].join('\n');
}

/**
 * Run an async function only once per process. Subsequent calls return the same promise.
 * @template {any[]} A
 * @param {(...args: A) => Promise<void>} fn
 * @returns {(...args: A) => Promise<void>}
 */
function once(fn) {
    let promise;
    return (...args) => (promise ??= fn(...args));
}

/**
 * Generate demo story files for a given framework.
 * @param {'react' | 'vue'} fw
 * @param {string} outputDir
 * @param {string} ext - file extension including dot (e.g. '.tsx' or '.vue')
 * @param {(msg: string) => void} log
 */
async function generateDemoStories(fw, outputDir, ext, log) {
    await fs.promises.mkdir(outputDir, { recursive: true });

    // Promise list of existing demos before generation
    const existingPromise = fs.promises.readdir(outputDir)
        .then((files) => new Set(files.filter((file) => file.endsWith('.stories.tsx'))))
        .catch(() => new Set());

    const groups = scanDemos(fw, ext);
    const importExt = ext === '.tsx' ? '' : ext;

    const generated = new Set();
    let count = 0;
    for (const { folder, sourceDir, storyTitle, demos } of groups.values()) {
        const prefix = path.relative(outputDir, sourceDir);
        const fileName = `${folder}.stories.tsx`;
        generated.add(fileName);
        await fs.promises.writeFile(
            path.join(outputDir, fileName),
            generateStories(folder, demos, { prefix, fw, importExt, storyTitle }),
        );
        count++;
    }

    // Delete stale files that were not re-generated
    const existing = await existingPromise;
    for (const file of existing) {
        if (!generated.has(file)) {
            await fs.promises.unlink(path.join(outputDir, file));
            log(`  Deleted stale demo story file: ${file}`);
        }
    }

    log(`Generated ${count} ${fw} demo story files in ${outputDir}`);
}

/**
 * Generate React demo story files.
 * @param {(msg: string) => void} [log] - Optional log function (e.g. Rollup's `this.info`). Falls back to `console.log`.
 */
export const generateReactDemoStories = once(async function generateReactDemoStories(log = console.log) {
    await generateDemoStories('react', REACT_OUTPUT_DIR, '.tsx', log);
});

/**
 * Generate Vue demo story files.
 * @param {(msg: string) => void} [log] - Optional log function (e.g. Rollup's `this.info`). Falls back to `console.log`.
 */
export const generateVueDemoStories = once(async function generateVueDemoStories(log = console.log) {
    await generateDemoStories('vue', VUE_OUTPUT_DIR, '.vue', log);
});

// Run directly when executed as a script
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    const hasReact = args.includes('--react');
    const hasVue = args.includes('--vue');
    const both = !hasReact && !hasVue;
    if (hasReact || both) await generateReactDemoStories();
    if (hasVue || both) await generateVueDemoStories();
}

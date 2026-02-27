/**
 * Build the extension and zip dist/ for Chrome Web Store submission.
 * Output: fab-to-fabrary-<version>.zip (contents rooted at dist/, no wrapper folder)
 *
 * Usage: bun run zip
 */

import { readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

// Read version from manifest so the zip name stays in sync
const manifest = await Bun.file('public/manifest.json').json();
const version: string = manifest.version;
const outFile = `fab-to-fabrary-${version}.zip`;

// Build first
console.log('Building…');
const build = Bun.spawnSync(['bun', 'run', 'build'], { stdio: ['inherit', 'inherit', 'inherit'] });
if (build.exitCode !== 0) {
  console.error('Build failed');
  process.exit(1);
}

// Collect every file under dist/ recursively
const IGNORE = new Set(['.DS_Store', 'Thumbs.db']);

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (IGNORE.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else {
      files.push(full);
    }
  }
  return files;
}

const distFiles = await walk('dist');

// Paths must be relative to dist/ so the zip has no wrapper folder but
// preserves subdirectory structure (e.g. icons/icon128.png).
const relativeFiles = distFiles.map((f) => f.replace(/^dist\//, ''));

// Resolve the output path to an absolute path before cd-ing into dist/
const absOutFile = resolve(outFile);

console.log(`Zipping ${distFiles.length} files → ${outFile}`);
const zip = Bun.spawnSync(['zip', absOutFile, ...relativeFiles], {
  cwd: 'dist',
  stdio: ['inherit', 'inherit', 'inherit'],
});
if (zip.exitCode !== 0) {
  console.error('zip failed');
  process.exit(1);
}

console.log(`✓ Created ${outFile}`);

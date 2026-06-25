/**
 * generate-css-vars.ts
 *
 * Reads design-tokens.ts, generates the `:root { ... }` CSS block,
 * and writes it into globals.css between the BEGIN_AUTO_TOKENS / END_AUTO_TOKENS markers.
 *
 * Run before dev/build to keep CSS variables in sync with design tokens.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

const TOKENS_PATH = resolve(__dirname, '..', 'src', 'styles', 'design-tokens.ts');
const CSS_PATH = resolve(__dirname, '..', 'src', 'styles', 'globals.css');

const BEGIN_MARKER = '/* BEGIN_AUTO_TOKENS';
const END_MARKER = '/* END_AUTO_TOKENS */';

async function main() {
  // Dynamic import — use file:// URL for Windows compatibility
  const tokensUrl = pathToFileURL(TOKENS_PATH).href;
  const { designTokens, generateCssVariables } = await import(tokensUrl);

  const cssBlock = generateCssVariables(designTokens);

  const original = readFileSync(CSS_PATH, 'utf-8');
  const beginIdx = original.indexOf(BEGIN_MARKER);
  const endIdx = original.indexOf(END_MARKER);

  if (beginIdx === -1 || endIdx === -1) {
    console.warn(
      `[generate-css-vars] Markers not found in globals.css. ` +
        `Expected ${BEGIN_MARKER} ... ${END_MARKER}`,
    );
    process.exit(1);
  }

  const before = original.slice(0, beginIdx);
  const after = original.slice(endIdx + END_MARKER.length);

  const updated = `${before}${BEGIN_MARKER} — Auto-generated from design-tokens.ts. DO NOT EDIT MANUALLY. */\n${cssBlock}\n${END_MARKER}${after}`;

  writeFileSync(CSS_PATH, updated, 'utf-8');
  console.log('[generate-css-vars] globals.css updated from design-tokens.ts');
}

main().catch((err) => {
  console.warn('[generate-css-vars] Failed:', err instanceof Error ? err.message : err);
  // Do NOT block the build — token sync is a convenience, not a hard requirement
  process.exit(0);
});

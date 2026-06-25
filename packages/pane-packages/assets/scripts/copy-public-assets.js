const fs = require('fs');
const path = require('path');

/**
 * Copy shared public assets from @pane/assets to the target app's public directory.
 *
 * Usage:
 *   node copy-public-assets.js <targetPublicDir>
 *
 * Example:
 *   node node_modules/@pane/assets/scripts/copy-public-assets.js ./public
 */

const targetPublicDir = process.argv[2];

if (!targetPublicDir) {
  console.error('Usage: node copy-public-assets.js <targetPublicDir>');
  process.exit(1);
}

const sourceDir = path.resolve(__dirname, '..', 'public');
const destDir = path.resolve(targetPublicDir);

function copyDirSync(src, dest) {
  if (!fs.existsSync(src)) {
    console.error(`Source directory does not exist: ${src}`);
    process.exit(1);
  }
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

copyDirSync(sourceDir, destDir);
console.log(`[copy-assets] Copied shared assets from ${sourceDir} to ${destDir}`);

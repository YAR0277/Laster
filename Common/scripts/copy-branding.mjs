import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, '../..');

const app = process.argv[2];

const filesByApp = {
  admin: ['laster-icon.png'],
  web: [
    'laster-icon.png',
    'laster-icon-transparent.png',
    'laster-driver-icon.jpeg',
  ],
};

if (!filesByApp[app]) {
  console.error('Usage: node copy-branding.mjs <admin|web>');
  process.exit(1);
}

const sourceDir = resolve(repoRoot, 'Common/assets/branding');
const publicDir = resolve(repoRoot, app === 'admin' ? 'Admin/public' : 'Web/public');

await mkdir(publicDir, { recursive: true });

for (const file of filesByApp[app]) {
  await copyFile(
    resolve(sourceDir, file),
    resolve(publicDir, file)
  );
  console.log(`Copied ${file} to ${app}/public`);
}

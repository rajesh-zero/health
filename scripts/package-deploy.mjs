import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const zipName = 'healthy-hostinger-deploy.zip';
const zipPath = path.join(rootDir, zipName);

const entries = [
  'package.json',
  'package-lock.json',
  'README.md',
  'DEPLOY_HOSTINGER.md',
  'docker-compose.yml',
  '.env.example',
  '.gitignore',
  'database',
  'server',
  'client',
  'scripts'
].filter((entry) => fs.existsSync(path.join(rootDir, entry)));

const exclusions = [
  'node_modules/*',
  '*/node_modules/*',
  'client/node_modules/*',
  'client/dist/*',
  '.git/*',
  '.env',
  '.env.*',
  'env.hostinger',
  '*.env',
  '*.hostinger',
  '*.zip',
  '*.log',
  '.DS_Store',
  '*/.DS_Store',
  '*/*/.DS_Store'
];

if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

const args = ['-rq', zipName, ...entries, '-x', ...exclusions];
execFileSync('zip', args, { cwd: rootDir, stdio: 'inherit' });

const listing = execFileSync('unzip', ['-l', zipName], { cwd: rootDir, encoding: 'utf8' });
const lines = listing.split('\n');
const forbidden = lines.filter((line) =>
  /(\s\.env(\b|\.(?!example))|\senv\.hostinger|\snode_modules\/|\sclient\/dist\/|\s\.git\/)/.test(line)
);
if (forbidden.length > 0) {
  fs.unlinkSync(zipPath);
  throw new Error(`Archive contained forbidden entries:\n${forbidden.join('\n')}`);
}
if (!lines.some((line) => line.trim().endsWith(' package.json'))) {
  throw new Error('Archive is missing package.json at root.');
}

const sizeKb = Math.round(fs.statSync(zipPath).size / 1024);
console.log(`Created ${zipName} (${sizeKb} KB) — package.json at root, no secrets or build artifacts included.`);

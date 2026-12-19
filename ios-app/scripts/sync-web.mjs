// Copies Hoop Twist web assets (including bundled fonts/) from src/ into ios-app/www/.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const iosApp = resolve(here, '..');
const srcDir = resolve(iosApp, '..', 'src');
const www = join(iosApp, 'www');
const FILES = ['index.html', 'style.css', 'puzzle.js', 'audio.js', 'ads.js', 'iap.js', 'game.js'];

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
for (const f of FILES) {
  const from = join(srcDir, f);
  if (!existsSync(from)) throw new Error('missing ' + from);
  cpSync(from, join(www, f));
}
if (existsSync(join(srcDir, 'fonts'))) {
  cpSync(join(srcDir, 'fonts'), join(www, 'fonts'), { recursive: true });
}
const html = readFileSync(join(www, 'index.html'), 'utf8');
if (!/viewport-fit=cover/.test(html)) throw new Error('index.html missing viewport-fit=cover');
console.log('sync:web copied', FILES.join(', '), '+ fonts/ ->', www);

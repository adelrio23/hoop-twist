// Capacitor 9 links @capacitor/ios as a local package ("capacitor-ios"), but some plugin
// manifests can resolve Capacitor from https://github.com/ionic-team/capacitor.git. When both
// appear, Xcode fails with "multiple similar targets 'Capacitor' ...". Point every manifest at
// the git package (same fix as The Hub's iOS app) so there is exactly one Capacitor.
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GIT = '.package(url: "https://github.com/ionic-team/capacitor.git", exact: "9.2.0")';
const files = [
  'ios/App/CapApp-SPM/Package.swift',
  'node_modules/@capacitor/haptics/Package.swift',
  // AdMob plugin (+ its engine dep): `cap sync` / npm postinstall rewrites Capacitor to the local
  // "capacitor-ios" symlink package, which would duplicate the git Capacitor package.
  'node_modules/@capacitor-community/admob/Package.swift',
];
for (const f of files) {
  const p = resolve(root, f);
  if (!existsSync(p)) { console.log('fix-spm: skip missing', f); continue; }
  let s = readFileSync(p, 'utf8');
  const before = s;
  s = s.replace(/\.package\(name:\s*"capacitor-ios",\s*path:\s*"[^"]+"\)/g, GIT);
  s = s.replace(/package:\s*"capacitor-ios"/g, 'package: "capacitor"');
  if (s !== before) writeFileSync(p, s);
  console.log('fix-spm:', f, s !== before ? 'updated' : 'already ok');
}
const sym = resolve(root, 'ios/App/CapApp-SPM/symlinks');
if (existsSync(sym)) rmSync(sym, { recursive: true, force: true });

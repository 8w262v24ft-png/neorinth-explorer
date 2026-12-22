// Collects the icons used by the app and the wallet widget into public/icons.js, so none are loaded from the internet.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const mdi = createRequire(import.meta.url)('@iconify-json/mdi/icons.json');
const root = new URL('..', import.meta.url).pathname;
const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(vue|ts|js)$/.test(e.name)) files.push(p);
  }
};
walk(path.join(root, 'src'));
walk(path.join(root, 'public/widget'));
const names = new Set();
for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(/["'`]mdi[:-]([a-z0-9-]+)["'`]/g)) names.add(m[1]);
const out = { prefix: 'mdi', width: mdi.width, height: mdi.height, icons: {} };
for (const n of [...names].sort()) {
  let icon = mdi.icons[n];
  for (let a = mdi.aliases?.[n]; !icon && a; a = mdi.aliases[a.parent]) icon = mdi.icons[a.parent];
  if (icon) out.icons[n] = { body: icon.body };
  else console.warn('Unknown icon:', n);
}
fs.writeFileSync(path.join(root, 'public/icons.js'), `// Material Design Icons, Apache 2.0. Made by scripts/icons.mjs.\nwindow.IconifyPreload = ${JSON.stringify(out)};\n`);
console.log(Object.keys(out.icons).length, 'icons');

// Concatenates src/*.js into the single self-contained index.html
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const dir = new URL('./src/', import.meta.url);
const js = readdirSync(dir).filter((f) => f.endsWith('.js')).sort().map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
const html = readFileSync(new URL('shell.html', dir), 'utf8').replace('/*__SCRIPT__*/', () => js);
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log(`index.html: ${(html.length / 1024).toFixed(1)} KB`);

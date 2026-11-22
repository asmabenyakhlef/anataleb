/// <reference types="node" />
/** Writes src/data/demo-data.json. Run with `npm run data:generate`. */
import fs from 'node:fs';
import path from 'node:path';
import { buildDemoData } from './demo-data/generate';

const out = path.resolve(__dirname, '..', 'src', 'data', 'demo-data.json');
const data = buildDemoData();
fs.writeFileSync(out, `${JSON.stringify(data)}\n`);

const counts = Object.entries(data)
  .filter(([, v]) => Array.isArray(v))
  .map(([k, v]) => `${k}: ${(v as unknown[]).length}`);
process.stdout.write(
  `wrote ${path.relative(process.cwd(), out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)\n`,
);
process.stdout.write(`${counts.join(', ')}\n`);

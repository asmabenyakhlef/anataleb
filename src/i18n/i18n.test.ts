/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const LOCALES = path.resolve(__dirname, 'locales');
const ROOT = path.resolve(__dirname, '..', '..');

function load(lang: string): Record<string, unknown> {
  const dir = path.join(LOCALES, lang);
  return Object.assign(
    {},
    ...fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))),
  );
}

/** Dotted paths of every string leaf. */
function leaves(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null) return [prefix];
  return Object.entries(obj).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k));
}

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : sourceFiles(p);
    return /\.tsx?$/.test(e.name) && !e.name.endsWith('.test.ts') ? [p] : [];
  });
}

const en = load('en');
const ar = load('ar');
const fr = load('fr');
const has = (o: Record<string, unknown>, key: string) =>
  key
    .split('.')
    .reduce<unknown>(
      (a, p) => (a && typeof a === 'object' ? (a as Record<string, unknown>)[p] : undefined),
      o,
    ) !== undefined;

describe('translations', () => {
  const enKeys = leaves(en).filter((k) => !k.startsWith('cities.'));

  it('Arabic and French have every English key', () => {
    expect(enKeys.filter((k) => !has(ar, k))).toEqual([]);
    expect(enKeys.filter((k) => !has(fr, k))).toEqual([]);
  });

  it('no language has keys the others lack', () => {
    const extra = (o: Record<string, unknown>) =>
      leaves(o).filter((k) => !k.startsWith('cities.') && !has(en, k));
    expect(extra(ar)).toEqual([]);
    expect(extra(fr)).toEqual([]);
  });

  it('every literal t("…") key used in the code exists', () => {
    const used = new Set<string>();
    for (const file of [...sourceFiles(path.join(ROOT, 'app')), ...sourceFiles(path.join(ROOT, 'src'))]) {
      for (const m of fs.readFileSync(file, 'utf8').matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) used.add(m[1]!);
    }
    expect([...used].filter((k) => !has(en, k)).sort()).toEqual([]);
  });
});

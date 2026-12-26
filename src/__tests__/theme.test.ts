/// <reference types="node" />
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { palettes, type Colors } from '@/ui/theme';

function rgb(colour: string): [number, number, number] {
  const hex = colour.slice(1);
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

function luminance(colour: string): number {
  const [r, g, b] = rgb(colour).map((value) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Hue in degrees, or null for greys and near-greys. */
function hue(colour: string): number | null {
  const [r, g, b] = rgb(colour);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (delta < 12) return null;
  const h = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return (h * 60 + 360) % 360;
}

const hexColours = (text: string) => text.match(/#[0-9a-fA-F]{6}\b/g) ?? [];

describe.each(Object.entries(palettes))('%s theme', (_, c: Colors) => {
  const text: [string, string, string][] = [
    ...(['canvas', 'surface', 'surfaceStrong', 'sheet', 'inputFill'] as const).flatMap((ground): [string, string, string][] => [
      [`text on ${ground}`, c.text, c[ground]],
      [`muted text on ${ground}`, c.textMuted, c[ground]],
    ]),
    ['faint text on canvas', c.textFaint, c.canvas],
    ['faint text on surface', c.textFaint, c.surface],
    ['link on canvas', c.accent, c.canvas],
    ['main button', c.onPrimary, c.primary],
    ['main button, pressed', c.onPrimary, c.primaryPressed],
    ['dark panel', c.onInk, c.ink],
    ['dark panel, muted', c.onInkMuted, c.ink],
    ['guide sign', c.onMoney, c.money],
    ['deduction on surface', c.moneyText, c.surface],
    ['delete on canvas', c.danger, c.canvas],
    ['delete on its fill', c.danger, c.dangerFill],
    ['tab', c.onBarMuted, c.bar],
  ];

  it.each(text)('%s is readable (4.5:1)', (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('marks input edges clearly (3:1)', () => {
    expect(contrast(c.inputEdge, c.canvas)).toBeGreaterThanOrEqual(3);
  });
});

describe('brand colours', () => {
  const root = join(__dirname, '../..');
  const files = [
    'src/ui/theme.ts',
    'src/domain/report.ts',
    'app.config.ts',
    ...['assets/illustrations', 'assets/brand'].flatMap((dir) => readdirSync(join(root, dir)).map((name) => `${dir}/${name}`)),
  ];

  it.each(files)('%s has no blue, violet or purple', (file) => {
    const offending = hexColours(readFileSync(join(root, file), 'utf8')).filter((colour) => {
      const h = hue(colour);
      return h !== null && h > 175 && h < 345;
    });
    expect(offending).toEqual([]);
  });
});

it('bundles the same illustrations as assets/illustrations', () => {
  const dir = join(__dirname, '../../assets/illustrations');
  const art = jest.requireActual<Record<string, string>>('@/art/generated');
  for (const file of readdirSync(dir)) {
    const name = file.replace('.svg', '');
    expect(art[name].trim()).toBe(readFileSync(join(dir, file), 'utf8').trim());
  }
});

import { palettes, type Colors } from '@/ui/theme';

type Rgba = [number, number, number, number];

function parse(colour: string): Rgba {
  if (colour.startsWith('#')) {
    const hex = colour.slice(1);
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16), 1];
  }
  const parts = colour.match(/[\d.]+/g);
  if (!parts || parts.length < 3) throw new Error(`Unreadable colour: ${colour}`);
  const [r, g, b, a = 1] = parts.map(Number);
  return [r, g, b, a];
}

/** Lays translucent colours over an opaque base, bottom first. */
function flatten(base: string, ...layers: string[]): Rgba {
  let [r, g, b] = parse(base);
  for (const layer of layers) {
    const [lr, lg, lb, la] = parse(layer);
    r = lr * la + r * (1 - la);
    g = lg * la + g * (1 - la);
    b = lb * la + b * (1 - la);
  }
  return [r, g, b, 1];
}

function luminance([r, g, b]: Rgba): number {
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(foreground: string, background: Rgba): number {
  const a = luminance(flatten(`rgb(${background.slice(0, 3).join(',')})`, foreground));
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * The brightest the backdrop gets behind a surface: the canvas with every glow at full
 * strength. Glows fade towards the corners, so real backgrounds are never stronger.
 */
function brightestBackdrop(c: Colors): string {
  const [r, g, b] = flatten(c.canvas, c.glowA, c.glowB, c.glowC);
  return `rgb(${r},${g},${b})`;
}

describe.each(Object.entries(palettes))('%s palette', (_name, c) => {
  const backdrops = [c.canvas, brightestBackdrop(c)];

  // WCAG AA: 4.5:1 for text. Every pairing the UI actually draws is listed.
  const pairs: [string, string, string[]][] = [
    ['text on the canvas', c.text, []],
    ['secondary text on the canvas', c.textMuted, []],
    ['faint text on the canvas', c.textFaint, []],
    ['accent labels on the canvas', c.accent, []],
    ['error text on the canvas', c.danger, []],
    ['text on a card', c.text, [c.card]],
    ['secondary text on a card', c.textMuted, [c.card]],
    ['accent labels on a card', c.accent, [c.card]],
    ['primary button label', c.onPrimary, [c.primaryFill]],
    ['glass button label', c.text, [c.glassFill]],
    ['ghost button label', c.text, [c.ghostFill]],
    ['text button label', c.accent, [c.ghostFill]],
    ['idle chip label', c.textMuted, [c.ghostFill]],
    ['selected chip label', c.text, [c.selectedFill]],
    ['secondary text on a selected option', c.textMuted, [c.selectedFill]],
    ['accent label on a selected panel', c.accent, [c.selectedFill]],
    ['delete button label', c.danger, [c.dangerFill]],
    ['input text', c.text, [c.inputFill]],
    ['input placeholder', c.textFaint, [c.inputFill]],
    ['flow header title', c.text, [c.veilSolid]],
    ['sheet text', c.text, [c.sheet]],
    ['sheet secondary text', c.textMuted, [c.sheet]],
  ];

  it.each(pairs)('%s is readable', (_label, foreground, layers) => {
    for (const backdrop of backdrops) {
      expect(contrast(foreground, flatten(backdrop, ...layers))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps tab bar labels readable without live blur', () => {
    for (const backdrop of backdrops) {
      const bar = flatten(backdrop, c.barSolid);
      expect(contrast(c.onBar, bar)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.onBarMuted, bar)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.onBar, flatten(backdrop, c.barSolid, c.barActive))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

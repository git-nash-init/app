import { useColorScheme } from 'react-native';

/**
 * Design tokens. The source of truth is DESIGN.md in the repository root (the Mercury
 * design language plus MileSnap's mobile adaptations). Screens use these roles, never
 * raw colour values, so the night and day themes stay in step.
 */
const night = {
  canvas: '#171721',
  card: 'rgba(30, 30, 42, 0.78)',
  cardRaised: 'rgba(40, 40, 56, 0.86)',
  sheet: 'rgba(30, 30, 42, 0.97)',
  text: '#ededf3',
  textMuted: '#c9c9d4',
  textFaint: '#b8b8c8',
  primary: '#5266eb',
  onPrimary: '#ffffff',
  /** Links, active icons and the label of quiet buttons. */
  accent: '#b9caf5',
  hairline: 'rgba(112, 112, 125, 0.45)',

  // Glass recipes: fill, edge and the gloss that fades down from the top edge.
  primaryFill: 'rgba(82, 102, 235, 0.92)',
  primaryEdge: 'rgba(196, 204, 255, 0.55)',
  primarySheen: 'rgba(255, 255, 255, 0.22)',
  glassFill: 'rgba(175, 178, 206, 0.20)',
  glassEdge: 'rgba(175, 178, 206, 0.36)',
  ghostFill: 'rgba(175, 178, 206, 0.10)',
  ghostEdge: 'rgba(175, 178, 206, 0.20)',
  selectedFill: 'rgba(156, 180, 232, 0.20)',
  selectedEdge: 'rgba(156, 180, 232, 0.55)',
  sheen: 'rgba(255, 255, 255, 0.14)',

  danger: '#ffb4c2',
  dangerFill: 'rgba(255, 110, 140, 0.14)',
  dangerEdge: 'rgba(255, 110, 140, 0.38)',

  inputFill: 'rgba(175, 178, 206, 0.10)',
  inputEdge: 'rgba(175, 178, 206, 0.30)',
  scrim: 'rgba(8, 8, 14, 0.62)',

  // The tab bar and toasts stay in the night colour in both themes.
  bar: 'rgba(23, 23, 33, 0.74)',
  barSolid: 'rgba(30, 30, 42, 0.96)',
  barEdge: 'rgba(175, 178, 206, 0.24)',
  onBar: '#ededf3',
  onBarMuted: '#a9a9b8',
  barActive: 'rgba(156, 180, 232, 0.22)',
  /** Frosted strip behind a flow's header and footer; the page shows through it. */
  veil: 'rgba(23, 23, 33, 0.58)',
  veilSolid: 'rgba(23, 23, 33, 0.94)',

  // Soft light behind everything, so glass has something to refract.
  glowA: 'rgba(82, 102, 235, 0.22)',
  glowB: 'rgba(138, 92, 246, 0.12)',
  glowC: 'rgba(156, 180, 232, 0.07)',
};

const day: typeof night = {
  canvas: '#fbfcfd',
  card: 'rgba(237, 236, 251, 0.80)',
  cardRaised: 'rgba(255, 255, 255, 0.88)',
  sheet: 'rgba(255, 255, 255, 0.98)',
  text: '#28253b',
  textMuted: '#554e7b',
  textFaint: '#5d587c',
  primary: '#5266eb',
  onPrimary: '#ffffff',
  accent: '#3443b8',
  hairline: 'rgba(195, 195, 204, 0.90)',

  primaryFill: '#5266eb',
  primaryEdge: 'rgba(58, 76, 205, 0.55)',
  primarySheen: 'rgba(255, 255, 255, 0.24)',
  glassFill: 'rgba(82, 102, 235, 0.10)',
  glassEdge: 'rgba(82, 102, 235, 0.26)',
  ghostFill: 'rgba(112, 115, 147, 0.10)',
  ghostEdge: 'rgba(112, 115, 147, 0.24)',
  selectedFill: 'rgba(82, 102, 235, 0.16)',
  selectedEdge: 'rgba(82, 102, 235, 0.50)',
  sheen: 'rgba(255, 255, 255, 0.60)',

  danger: '#a01d38',
  dangerFill: 'rgba(176, 35, 63, 0.08)',
  dangerEdge: 'rgba(200, 40, 75, 0.30)',

  inputFill: 'rgba(255, 255, 255, 0.72)',
  inputEdge: 'rgba(112, 115, 147, 0.34)',
  scrim: 'rgba(23, 23, 33, 0.45)',

  bar: 'rgba(23, 23, 33, 0.80)',
  barSolid: 'rgba(30, 30, 42, 0.97)',
  barEdge: 'rgba(175, 178, 206, 0.24)',
  onBar: '#ededf3',
  onBarMuted: '#a9a9b8',
  barActive: 'rgba(156, 180, 232, 0.22)',
  veil: 'rgba(251, 252, 253, 0.62)',
  veilSolid: 'rgba(251, 252, 253, 0.95)',

  glowA: 'rgba(82, 102, 235, 0.14)',
  glowB: 'rgba(237, 236, 251, 1)',
  glowC: 'rgba(156, 180, 232, 0.20)',
};

export type Colors = typeof night;
export const palettes = { night, day };

/** 8dp base grid (DESIGN.md "Spacing System"), with one half step for tight gaps. */
export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, huge: 40, section: 56 } as const;
export const radius = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, sheet: 28, pill: 999 } as const;

/** Minimum touch target. Mercury's web pills are 40px; on a phone they grow to 48dp. */
export const TOUCH = 48;
/** Height of the main action buttons. */
export const BUTTON_HEIGHT = 52;
/** The floating tab bar: its height and the gap that lifts it off the screen edge. */
export const TAB_BAR = { height: 64, gap: 12 } as const;
/** Readable line length on tablets and in the browser preview. */
export const MAX_WIDTH = 640;

/**
 * Live backdrop blur on bars. On Android it needs Android 12+; older versions get the
 * same glass without the blur. Set to false to turn live blur off everywhere.
 */
export const LIVE_BLUR = true;

/** Inter, the open substitute DESIGN.md names for Mercury's own typeface. Never bolder than 500. */
export const font = { light: 'Inter_300Light', regular: 'Inter_400Regular', medium: 'Inter_500Medium' } as const;

// Weight comes from the font file, so no fontWeight here: Android would fake a bold on top of it.
export const type = {
  stat: { fontFamily: font.regular, fontSize: 48, lineHeight: 54, letterSpacing: 0.4 },
  display: { fontFamily: font.regular, fontSize: 36, lineHeight: 42, letterSpacing: 0.3 },
  headline: { fontFamily: font.medium, fontSize: 28, lineHeight: 34, letterSpacing: 0.3 },
  title: { fontFamily: font.medium, fontSize: 20, lineHeight: 26, letterSpacing: 0.2 },
  bodyLg: { fontFamily: font.light, fontSize: 18, lineHeight: 26 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: font.medium, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, letterSpacing: 0.07 },
  smallStrong: { fontFamily: font.medium, fontSize: 14, lineHeight: 20, letterSpacing: 0.07 },
  label: { fontFamily: font.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.7, textTransform: 'uppercase' },
  legal: { fontFamily: font.regular, fontSize: 12, lineHeight: 17, letterSpacing: 0.24 },
} as const;

export type TypeVariant = keyof typeof type;

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? night : day;
}

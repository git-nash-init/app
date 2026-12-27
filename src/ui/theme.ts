import { Platform, useColorScheme } from 'react-native';

/**
 * Design tokens. The source of truth is DESIGN.md in the repository root ("The open
 * road": road paint, asphalt and highway signs). Screens use these roles, never raw
 * colour values, so the day and night themes stay in step.
 */
const day = {
  canvas: '#FFFFFF',
  /** Cards and grouped rows. */
  surface: '#F4F4F1',
  surfaceStrong: '#E6E6E0',
  sheet: '#FFFFFF',
  text: '#000000',
  textMuted: '#4A4A46',
  textFaint: '#666661',
  /** Road paint: the one main action on a screen, and whatever is selected. Always black text. */
  primary: '#FFED00',
  primaryPressed: '#E6D200',
  onPrimary: '#000000',
  /** Icons and links that need to stand out without being the main action. */
  accent: '#000000',
  /** Asphalt: the dark panels. */
  ink: '#111111',
  onInk: '#FFFFFF',
  onInkMuted: '#C4C4BE',
  hairline: '#DCDCD6',
  outline: '#111111',

  /** Guide-sign green: money saved and confirmations. */
  money: '#0B7A3B',
  onMoney: '#FFFFFF',
  moneyText: '#0B7A3B',
  amber: '#F5A623',
  /** Chart bars: this year, and the year before it for context. */
  chart: '#0B7A3B',
  chartPast: '#8A8A84',

  danger: '#B3261E',
  onDanger: '#FFFFFF',
  dangerFill: '#FBE9E6',

  inputFill: '#FFFFFF',
  inputEdge: '#8A8A84',
  scrim: 'rgba(0, 0, 0, 0.6)',

  bar: '#111111',
  onBar: '#FFFFFF',
  onBarMuted: '#B8B8B2',

  /** The painted scenery behind the dashboard road. */
  sky: '#FFF3D1',
  sun: '#F5A623',
  hillFar: '#F2D08A',
  hillNear: '#0B7A3B',
  road: '#2A2A28',
};

export type Colors = typeof day;

const night: Colors = {
  canvas: '#0F0F0E',
  surface: '#1C1C1A',
  surfaceStrong: '#2D2D2A',
  sheet: '#1C1C1A',
  text: '#FFFFFF',
  textMuted: '#C9C9C3',
  textFaint: '#A3A39D',
  primary: '#FFED00',
  primaryPressed: '#E6D200',
  onPrimary: '#000000',
  accent: '#FFED00',
  ink: '#262624',
  onInk: '#FFFFFF',
  onInkMuted: '#C4C4BE',
  hairline: '#363632',
  outline: '#8A8A84',

  money: '#0B7A3B',
  onMoney: '#FFFFFF',
  moneyText: '#57C283',
  amber: '#F5A623',
  chart: '#35A266',
  chartPast: '#8A8A84',

  danger: '#FF9A8C',
  onDanger: '#000000',
  dangerFill: '#3A1A16',

  inputFill: '#141413',
  inputEdge: '#7A7A74',
  scrim: 'rgba(0, 0, 0, 0.72)',

  bar: '#000000',
  onBar: '#FFFFFF',
  onBarMuted: '#B8B8B2',

  sky: '#1A1814',
  sun: '#FFF3D1',
  hillFar: '#2B2720',
  hillNear: '#07552A',
  road: '#2A2A28',
};

export const palettes = { night, day };

export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, huge: 40, section: 56 } as const;
/** Everything is square-cut except road signs, which have the rounded corners real ones do. */
export const radius = { none: 0, cut: 2, sign: 10 } as const;

/** Minimum touch target. */
export const TOUCH = 48;
export const BUTTON_HEIGHT = 54;
export const TAB_BAR_HEIGHT = 62;
/** Readable line length on tablets and in the browser preview. */
export const MAX_WIDTH = 640;

/** Overpass, drawn from the lettering on US highway signs. */
export const font = {
  regular: 'Overpass_400Regular',
  medium: 'Overpass_600SemiBold',
  bold: 'Overpass_800ExtraBold',
  heavy: 'Overpass_900Black',
} as const;

// Weight comes from the font file, so no fontWeight here: Android would fake a bold on top of it.
export const type = {
  stat: { fontFamily: font.heavy, fontSize: 56, lineHeight: 58, letterSpacing: -1.6 },
  display: { fontFamily: font.heavy, fontSize: 42, lineHeight: 43, letterSpacing: -1.2 },
  headline: { fontFamily: font.heavy, fontSize: 32, lineHeight: 34, letterSpacing: -0.8 },
  title: { fontFamily: font.bold, fontSize: 21, lineHeight: 25, letterSpacing: -0.3 },
  bodyLg: { fontFamily: font.regular, fontSize: 18, lineHeight: 26 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: font.bold, fontSize: 16, lineHeight: 21, letterSpacing: -0.1 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: font.bold, fontSize: 14, lineHeight: 19 },
  label: { fontFamily: font.bold, fontSize: 13, lineHeight: 17 },
  legal: { fontFamily: font.regular, fontSize: 12, lineHeight: 17 },
} as const;

export type TypeVariant = keyof typeof type;

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? night : day;
}

/** An iPhone's number pad has no key to close it, so dragging the page does. */
export const DISMISS_KEYBOARD = Platform.OS === 'ios' ? 'on-drag' : 'none';

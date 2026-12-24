import { useColorScheme } from 'react-native';

/**
 * Design tokens, organised by Material 3 colour roles. Screens use roles
 * (`surface`, `onPrimary`), never raw hex values, so light and dark stay in step.
 * Text/background pairs meet WCAG AA (4.5:1) in both schemes.
 */
const light = {
  background: '#F5F7F5',
  surface: '#FFFFFF',
  surfaceVariant: '#EBEFEC',
  outline: '#D5DBD7',
  outlineStrong: '#8A9690',
  text: '#0F1A17',
  textMuted: '#4F5D58',
  primary: '#0B5D4E',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D2EEE5',
  onPrimaryContainer: '#063B31',
  tertiary: '#9A4A06',
  tertiaryContainer: '#FCE7CC',
  onTertiaryContainer: '#5C2B00',
  danger: '#B3261E',
  onDanger: '#FFFFFF',
  dangerContainer: '#FBE4E2',
  success: '#17714A',
  scrim: 'rgba(8, 16, 13, 0.5)',
  heroTop: '#0E7C66',
  heroBottom: '#0B5D4E',
  onHero: '#FFFFFF',
  onHeroMuted: '#CDEBE2',
};

const dark: typeof light = {
  background: '#0B110F',
  surface: '#141C19',
  surfaceVariant: '#1D2824',
  outline: '#2B3934',
  outlineStrong: '#73827C',
  text: '#ECF2EF',
  textMuted: '#A5B4AE',
  primary: '#63D5B7',
  onPrimary: '#00382D',
  primaryContainer: '#0E4B3F',
  onPrimaryContainer: '#C2F1E3',
  tertiary: '#F2B36B',
  tertiaryContainer: '#4A2E0B',
  onTertiaryContainer: '#FCE2BF',
  danger: '#F2B8B5',
  onDanger: '#601410',
  dangerContainer: '#4A1512',
  success: '#7BD8A9',
  scrim: 'rgba(0, 0, 0, 0.6)',
  heroTop: '#12705D',
  heroBottom: '#0C4A3E',
  onHero: '#FFFFFF',
  onHeroMuted: '#BFE6DA',
};

export type Colors = typeof light;
export const palettes = { light, dark };

/** 4dp grid. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

/** Minimum touch target (Material: 48dp). */
export const TOUCH = 48;

export const type = {
  display: { fontSize: 36, lineHeight: 44, fontWeight: '700', letterSpacing: -0.5 },
  headline: { fontSize: 24, lineHeight: 32, fontWeight: '700', letterSpacing: -0.2 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  small: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  smallStrong: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
} as const;

export type TypeVariant = keyof typeof type;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}

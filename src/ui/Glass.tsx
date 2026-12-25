import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { createContext, useContext, type ComponentRef, type RefObject } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { LIVE_BLUR, radius as radii, useColors, useIsDark, type Colors } from './theme';

export type GlassTone = 'primary' | 'glass' | 'ghost' | 'selected' | 'danger' | 'bar' | 'veil';

/**
 * The view a bar blurs. A screen wraps its scrolling content in a BlurTargetView and
 * provides the ref here; bars rendered beside (never inside) that view can then blur it.
 */
/** What a ref to a View points at. */
export type ViewRef = ComponentRef<typeof View>;

export const BlurTargetContext = createContext<RefObject<ViewRef | null> | null>(null);

interface Recipe {
  fill: string;
  edge: string;
  sheen: string;
}

function recipe(colors: Colors, tone: GlassTone): Recipe {
  switch (tone) {
    case 'primary':
      return { fill: colors.primaryFill, edge: colors.primaryEdge, sheen: colors.primarySheen };
    case 'ghost':
      return { fill: colors.ghostFill, edge: colors.ghostEdge, sheen: colors.sheen };
    case 'selected':
      return { fill: colors.selectedFill, edge: colors.selectedEdge, sheen: colors.sheen };
    case 'danger':
      return { fill: colors.dangerFill, edge: colors.dangerEdge, sheen: colors.sheen };
    case 'bar':
      return { fill: colors.bar, edge: colors.barEdge, sheen: 'rgba(255, 255, 255, 0.10)' };
    case 'veil':
      return { fill: colors.veil, edge: colors.ghostEdge, sheen: 'rgba(255, 255, 255, 0)' };
    default:
      return { fill: colors.glassFill, edge: colors.glassEdge, sheen: colors.sheen };
  }
}

/** Foreground colour that reads on each glass tone. */
export function useGlassForeground(tone: GlassTone): string {
  const colors = useColors();
  if (tone === 'primary') return colors.onPrimary;
  if (tone === 'danger') return colors.danger;
  if (tone === 'bar') return colors.onBar;
  return colors.text;
}

export interface GlassProps extends ViewProps {
  tone?: GlassTone;
  radius?: number;
  /** Blur what is behind (bars only). Needs a BlurTargetContext on Android. */
  blur?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * The app's glass surface: a translucent fill, a bright hairline edge and a gloss that
 * fades down from the top. Every button, chip and bar is built from it.
 */
export function Glass({ tone = 'glass', radius = radii.pill, blur = false, style, children, ...rest }: GlassProps) {
  const colors = useColors();
  const dark = useIsDark();
  const target = useContext(BlurTargetContext);
  const { fill, edge, sheen } = recipe(colors, tone);
  const liveBlur = blur && LIVE_BLUR && (Platform.OS !== 'android' || target !== null);
  // Without the blur a bar needs a denser fill to keep its labels readable over content.
  const flatFill = !blur ? fill : tone === 'bar' ? colors.barSolid : tone === 'veil' ? colors.veilSolid : fill;

  return (
    <View
      style={[styles.base, { borderRadius: radius, borderColor: edge, backgroundColor: liveBlur ? 'transparent' : flatFill }, style]}
      {...rest}>
      {liveBlur ? (
        <>
          <BlurView
            style={StyleSheet.absoluteFill}
            intensity={48}
            tint={dark || tone === 'bar' ? 'dark' : 'light'}
            blurMethod="dimezisBlurViewSdk31Plus"
            blurTarget={target ?? undefined}
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
        </>
      ) : null}
      <LinearGradient
        pointerEvents="none"
        colors={[sheen, 'rgba(255, 255, 255, 0)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.sheen}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, overflow: 'hidden' },
  sheen: { position: 'absolute', left: 0, right: 0, top: 0, height: '62%' },
});

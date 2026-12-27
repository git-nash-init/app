import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, type ButtonVariant, type IconName } from './Button';
import { StepProgress } from './Misc';
import { Text } from './Text';
import { DISMISS_KEYBOARD, MAX_WIDTH, space, useColors } from './theme';

export const TOP_BAR_HEIGHT = 56;

export interface FlowAction {
  label: string;
  onPress: () => void;
  icon?: IconName;
  trailingIcon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  variant?: ButtonVariant;
  testID?: string;
}

export function goBack(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export interface TopBarProps {
  /** Shown in the bar when the page has no step progress. */
  title?: string;
  step?: number;
  steps?: number;
  /** Defaults to going back one page. Pass null to hide the button. */
  onBack?: (() => void) | null;
  /** An arrow for "one page back", a cross for "leave this task". */
  backIcon?: 'arrow-left' | 'close';
  right?: ReactNode;
}

export function TopBar({ title, step, steps, onBack = goBack, backIcon = 'arrow-left', right }: TopBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }}>
      <View style={styles.bar}>
        {onBack ? (
          <IconButton icon={backIcon} label={backIcon === 'close' ? 'Close' : 'Back'} onPress={onBack} testID={backIcon === 'close' ? 'flow-close' : 'flow-back'} />
        ) : (
          <View style={styles.barGap} />
        )}
        <View style={styles.barMiddle}>
          {step && steps ? (
            <StepProgress step={step} steps={steps} />
          ) : title ? (
            <Text variant="title" numberOfLines={1} accessibilityRole="header" testID="screen-title">
              {title}
            </Text>
          ) : null}
        </View>
        {right ?? <View style={styles.barGap} />}
      </View>
    </View>
  );
}

export interface FlowScreenProps extends TopBarProps {
  heading?: string;
  /** One or two sentences under the heading. */
  lead?: string;
  /** Full-bleed artwork between the bar and the heading. */
  hero?: ReactNode;
  /** The page's main action, pinned at the bottom. */
  primary?: FlowAction;
  /** Below it, and out of the way while typing: the keyboard leaves little room as it is. */
  secondary?: FlowAction;
  children?: ReactNode;
}

/** Shell for every full-screen page outside the tabs: setup, the entry forms and export. */
export function FlowScreen({ heading, lead, hero, primary, secondary, children, ...bar }: FlowScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { onBack } = bar;
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const subscriptions = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);

  // Android's back gesture does what the button in the bar does, so a half-filled form still asks first.
  useEffect(() => {
    if (!onBack) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack]);

  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: colors.canvas }]} behavior="padding">
      <TopBar {...bar} />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode={DISMISS_KEYBOARD} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {hero}
        <View style={styles.column}>
          {heading ? (
            <View style={styles.heading}>
              <Text variant="headline" accessibilityRole="header" testID="flow-heading">
                {heading}
              </Text>
              {lead ? <Text color="textMuted">{lead}</Text> : null}
            </View>
          ) : null}
          {children}
        </View>
      </ScrollView>
      {primary || secondary ? (
        <View style={[styles.footer, { borderTopColor: colors.hairline, paddingBottom: insets.bottom + space.sm }]}>
          <View style={styles.footerColumn}>
            {primary ? <Button variant={primary.variant ?? 'filled'} {...primary} /> : null}
            {secondary && !(typing && primary) ? <Button variant={secondary.variant ?? 'text'} {...secondary} /> : null}
          </View>
        </View>
      ) : (
        <View style={{ height: insets.bottom }} />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { height: TOP_BAR_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xxs, gap: space.xxs },
  barGap: { width: space.sm },
  barMiddle: { flex: 1, justifyContent: 'center' },
  content: { paddingBottom: space.xl },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space.md, paddingHorizontal: space.md, paddingTop: space.md },
  heading: { gap: space.xs },
  footer: { borderTopWidth: 1, paddingTop: space.sm, paddingHorizontal: space.md },
  footerColumn: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space.xs },
});

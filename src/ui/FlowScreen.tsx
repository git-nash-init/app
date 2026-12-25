import { BlurTargetView } from 'expo-blur';
import { router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from './Backdrop';
import { Button, IconButton, type ButtonVariant, type IconName } from './Button';
import { BlurTargetContext, Glass, type ViewRef } from './Glass';
import { StepProgress } from './Misc';
import { Text } from './Text';
import { MAX_WIDTH, space } from './theme';

const BAR_HEIGHT = 60;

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

export interface TopBarProps {
  /** Shown in the bar when the page has no step progress. */
  title?: string;
  step?: number;
  steps?: number;
  /** Defaults to going back one page. Pass null to hide the back button (first page of a flow). */
  onBack?: (() => void) | null;
  /** Shows a close button that leaves the whole flow. */
  onClose?: () => void;
  right?: ReactNode;
}

/** Frosted header strip: back, step progress or a title, and one optional control on the right. */
export function TopBar({ title, step, steps, onBack, onClose, right }: TopBarProps) {
  const insets = useSafeAreaInsets();
  const back = onBack === undefined ? () => (router.canGoBack() ? router.back() : router.replace('/')) : onBack;
  return (
    <Glass tone="veil" blur radius={0} style={[styles.bar, styles.topBar, { paddingTop: insets.top, height: insets.top + BAR_HEIGHT }]}>
      <View style={styles.barRow}>
        <View style={styles.barSide}>
          {back ? <IconButton icon="arrow-left" label="Back" onPress={back} testID="flow-back" /> : null}
        </View>
        <View style={styles.barMiddle}>
          {step && steps ? (
            <StepProgress step={step} steps={steps} />
          ) : title ? (
            <Text variant="bodyStrong" align="center" numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
        </View>
        <View style={[styles.barSide, styles.barSideRight]}>
          {right ?? (onClose ? <IconButton icon="close" label="Close" onPress={onClose} testID="flow-close" /> : null)}
        </View>
      </View>
    </Glass>
  );
}

export interface FlowScreenProps extends TopBarProps {
  /** The page's question or heading, set large at the top of the content. */
  heading?: string;
  /** One or two sentences under the heading. */
  lead?: string;
  eyebrow?: string;
  /** The page's single main action, pinned at the bottom. */
  primary?: FlowAction;
  secondary?: FlowAction;
  /** Small print under the buttons. */
  footnote?: string;
  children?: ReactNode;
}

/**
 * Shell for every full-screen page outside the tabs: onboarding, the step-by-step flows
 * and the edit pages. Content scrolls under a frosted header and a frosted action bar.
 */
export function FlowScreen({ heading, lead, eyebrow, primary, secondary, footnote, children, ...bar }: FlowScreenProps) {
  const insets = useSafeAreaInsets();
  const target = useRef<ViewRef>(null);
  const [footerHeight, setFooterHeight] = useState(0);
  const hasFooter = Boolean(primary || secondary);

  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding">
      <View style={styles.root}>
        <BlurTargetView ref={target} style={StyleSheet.absoluteFill}>
          <Backdrop />
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.content,
              {
                paddingTop: insets.top + BAR_HEIGHT + space.lg,
                paddingBottom: (hasFooter ? footerHeight : insets.bottom) + space.xl,
              },
            ]}>
            <View style={styles.column}>
              {heading ? (
                <View style={styles.headingBlock}>
                  {eyebrow ? (
                    <Text variant="label" color="accent">
                      {eyebrow}
                    </Text>
                  ) : null}
                  <Text variant="headline" accessibilityRole="header" testID="flow-heading">
                    {heading}
                  </Text>
                  {lead ? (
                    <Text variant="bodyLg" color="textMuted">
                      {lead}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {children}
            </View>
          </ScrollView>
        </BlurTargetView>

        <BlurTargetContext.Provider value={target}>
          <TopBar {...bar} />
          {hasFooter ? (
            <Glass
              tone="veil"
              blur
              radius={0}
              style={[styles.bar, styles.footer, { paddingBottom: insets.bottom + space.sm }]}
              onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}>
              <View style={styles.footerColumn}>
                {primary ? <Button variant={primary.variant ?? 'filled'} {...primary} /> : null}
                {secondary ? <Button variant={secondary.variant ?? 'text'} {...secondary} /> : null}
                {footnote ? (
                  <Text variant="legal" color="textMuted" align="center">
                    {footnote}
                  </Text>
                ) : null}
              </View>
            </Glass>
          ) : null}
        </BlurTargetContext.Provider>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: space.md },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space.md },
  headingBlock: { gap: space.xs, marginBottom: space.xs },
  bar: { position: 'absolute', left: 0, right: 0, borderWidth: 0 },
  topBar: { top: 0, borderBottomWidth: StyleSheet.hairlineWidth },
  barRow: { height: BAR_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs, gap: space.xs },
  barSide: { minWidth: 48, alignItems: 'flex-start' },
  barSideRight: { alignItems: 'flex-end' },
  barMiddle: { flex: 1, justifyContent: 'center', paddingHorizontal: space.xs },
  footer: { bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, paddingHorizontal: space.md },
  footerColumn: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space.xs },
});

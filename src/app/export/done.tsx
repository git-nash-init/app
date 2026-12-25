import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useExportReport } from '@/features/exportFlow';
import { leaveFlow } from '@/features/tripFlow';
import { useExportFlow } from '@/store/exportFlowStore';
import { FlowScreen, Glass, Text, space, useColors } from '@/ui';

export default function ExportDoneScreen() {
  const colors = useColors();
  const { period } = useExportReport();
  const format = useExportFlow((state) => state.lastFormat);
  const other = format === 'pdf' ? 'CSV' : 'PDF';

  return (
    <FlowScreen
      onBack={null}
      primary={{ label: 'Done', icon: 'check', onPress: leaveFlow, testID: 'export-done' }}
      secondary={{ label: `Also export as ${other}`, variant: 'tonal', onPress: () => router.back(), testID: 'export-again' }}>
      <View style={styles.hero}>
        <Glass tone="primary" style={styles.mark}>
          <MaterialCommunityIcons name="check" size={36} color={colors.onPrimary} />
        </Glass>
        <Text variant="headline" align="center" accessibilityRole="header" testID="flow-heading">
          Report ready
        </Text>
        <Text variant="bodyLg" color="textMuted" align="center">
          Your {period.label} report was created as a {(format ?? 'pdf').toUpperCase()} file and handed to the app you chose.
        </Text>
        <Text variant="small" color="textMuted" align="center">
          MileSnap keeps no copy of the file. You can create it again at any time.
        </Text>
      </View>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.sm, paddingTop: space.section },
  mark: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
});

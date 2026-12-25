import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CATEGORY_LABEL, CURRENCIES, RECEIPT_CATEGORIES, type ReceiptCategory } from '@/domain';
import { CATEGORY_ICON } from '@/features/activity';
import { confirmLeaveReceipt, RECEIPT_STEPS } from '@/features/receiptFlow';
import { useReceiptFlow } from '@/store/draftStore';
import { useSettingsStore } from '@/store/settingsStore';
import { Chip, Field, FlowScreen, Glass, ScalePressable, Text, radius, space, useColors } from '@/ui';

function CategoryTile({ category, selected, onPress }: { category: ReceiptCategory; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <ScalePressable
      onPress={onPress}
      pressedScale={0.97}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={CATEGORY_LABEL[category]}
      testID={`category-${category}`}
      containerStyle={styles.tileWrap}>
      <Glass tone={selected ? 'selected' : 'ghost'} radius={radius.lg} style={styles.tile}>
        <MaterialCommunityIcons name={CATEGORY_ICON[category]} size={24} color={selected ? colors.accent : colors.textMuted} />
        <Text variant="smallStrong" numberOfLines={1}>
          {CATEGORY_LABEL[category]}
        </Text>
      </Glass>
    </ScalePressable>
  );
}

export default function ReceiptCategoryScreen() {
  const flow = useReceiptFlow();
  const homeCurrency = useSettingsStore((state) => state.settings.currency);

  return (
    <FlowScreen
      step={2}
      steps={RECEIPT_STEPS}
      onClose={confirmLeaveReceipt}
      heading="What was it for?"
      lead="Categories group your expenses in the dashboard and in reports."
      primary={{ label: 'Continue', trailingIcon: 'arrow-right', onPress: () => router.push('/receipt/new/review'), testID: 'receipt-next' }}>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {RECEIPT_CATEGORIES.map((category) => (
          <CategoryTile key={category} category={category} selected={flow.category === category} onPress={() => flow.patch({ category })} />
        ))}
      </View>
      {flow.category === 'fuel' ? (
        <Text variant="small" color="textMuted">
          Fuel is tracked but not added to your savings estimate, because the mileage rate already covers it.
        </Text>
      ) : null}

      <View style={styles.group}>
        <Text variant="smallStrong" color="textMuted">
          Currency
        </Text>
        <View style={styles.wrap}>
          {CURRENCIES.map((option) => (
            <Chip key={option} label={option} selected={flow.currency === option} onPress={() => flow.patch({ currency: option })} />
          ))}
        </View>
        {flow.currency !== homeCurrency ? (
          <Text variant="small" color="textMuted">
            Receipts in a currency other than {homeCurrency} are kept in your log but left out of totals and reports.
          </Text>
        ) : null}
      </View>

      <Field
        label="Notes (optional)"
        value={flow.notes}
        onChangeText={(notes) => flow.patch({ notes })}
        placeholder="What it was for"
        maxLength={200}
        multiline
        testID="receipt-notes"
      />
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  tileWrap: { flexBasis: '31%', flexGrow: 1 },
  tile: { alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingVertical: space.md, paddingHorizontal: space.xs, minHeight: 88 },
  group: { gap: space.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});

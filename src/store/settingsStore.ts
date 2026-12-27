import { getLocales } from 'expo-localization';
import { create } from 'zustand';

import { kvGet, kvSet } from '@/db/kvRepo';
import { CURRENCIES, dateOrderFor, defaultSettings, REGIONS, setDateOrder, type Settings } from '@/domain';

const KEY = 'user_settings';

function detectDefaults(): Settings {
  const locale = getLocales()[0];
  return defaultSettings(locale?.regionCode, locale?.currencyCode, locale?.measurementSystem);
}

/** Guards against a corrupt or older stored value: unknown fields fall back to detected defaults. */
function sanitise(stored: Partial<Settings> | null, fallback: Settings): Settings {
  if (!stored) return fallback;
  const region = stored.region && stored.region in REGIONS ? stored.region : fallback.region;
  const { rateModes } = REGIONS[region];
  return {
    region,
    currency: stored.currency && CURRENCIES.includes(stored.currency) ? stored.currency : fallback.currency,
    distanceUnit: stored.distanceUnit === 'mi' || stored.distanceUnit === 'km' ? stored.distanceUnit : fallback.distanceUnit,
    rateMode: stored.rateMode && rateModes.includes(stored.rateMode) ? stored.rateMode : rateModes[0],
    customRate: typeof stored.customRate === 'number' && stored.customRate >= 0 ? stored.customRate : fallback.customRate,
    taxRatePct:
      typeof stored.taxRatePct === 'number' && stored.taxRatePct >= 0 && stored.taxRatePct <= 100
        ? stored.taxRatePct
        : fallback.taxRatePct,
  };
}

interface SettingsState {
  settings: Settings;
  loaded: boolean;
  /** True on the very first launch, before the user has seen the detected region. */
  firstRun: boolean;
  load: () => Promise<void>;
  update: (patch: Partial<Settings>) => Promise<void>;
  /** Takes over the settings of a backup. */
  restore: (settings: Partial<Settings>) => Promise<void>;
  /** Switches region and adopts that region's currency, unit, rates and typical tax rate. */
  applyRegion: (region: Settings['region']) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: defaultSettings('US'),
  loaded: false,
  firstRun: false,

  load: async () => {
    const detected = detectDefaults();
    const stored = await kvGet<Partial<Settings>>(KEY);
    const settings = sanitise(stored, detected);
    if (!stored) await kvSet(KEY, settings);
    setDateOrder(dateOrderFor(settings.region));
    set({ settings, loaded: true, firstRun: !stored });
  },

  update: async (patch) => {
    const settings = sanitise({ ...get().settings, ...patch }, get().settings);
    setDateOrder(dateOrderFor(settings.region));
    set({ settings });
    await kvSet(KEY, settings);
  },

  restore: async (stored) => {
    const settings = sanitise(stored, get().settings);
    setDateOrder(dateOrderFor(settings.region));
    set({ settings });
    await kvSet(KEY, settings);
  },

  applyRegion: async (region) => {
    const preset = REGIONS[region];
    const current = get().settings;
    const adopted = defaultSettings(region);
    const next: Settings =
      region === 'OTHER'
        ? { ...current, region, rateMode: 'custom' }
        : {
            ...adopted,
            // A rate the user typed is kept for when they switch back to "custom", unless it was in another currency.
            customRate: adopted.currency === current.currency ? current.customRate : adopted.customRate,
            taxRatePct: preset.defaultTaxRatePct,
          };
    // Before the state update, so screens re-render with the new date style.
    setDateOrder(dateOrderFor(next.region));
    set({ settings: next });
    await kvSet(KEY, next);
  },
}));

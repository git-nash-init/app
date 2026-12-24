import Constants from 'expo-constants';

interface Extra {
  privacyPolicyUrl?: string;
  supportEmail?: string;
}

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

function httpsUrl(value: string | undefined): string | null {
  return value && /^https:\/\/\S+$/.test(value) ? value : null;
}

/** Build-time values from `app.config.ts` (which reads them from the environment). */
export const appConfig = {
  version: Constants.expoConfig?.version ?? '1.0.0',
  privacyPolicyUrl: httpsUrl(extra.privacyPolicyUrl),
  supportEmail: extra.supportEmail && /^\S+@\S+\.\S+$/.test(extra.supportEmail) ? extra.supportEmail : null,
};

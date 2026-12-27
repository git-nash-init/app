import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * All identity and monetization values come from the environment (.env, CI secrets).
 * Nothing production-specific is committed: with no env set, the app builds with
 * Google's public sample AdMob IDs, which only ever serve test ads.
 */

// Google's documented sample App IDs. Safe to ship in source; they never earn or risk an account.
const ADMOB_SAMPLE_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
const ADMOB_SAMPLE_APP_ID_IOS = 'ca-app-pub-3940256099942544~1458002511';

// Placeholder until the real identity is chosen. It is permanent after the first store upload.
const DEFAULT_APP_ID = 'com.milesnap.app';

const PAINT = '#FFED00';

function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const androidPackage = env('APP_ANDROID_PACKAGE') ?? DEFAULT_APP_ID;
  const versionCode = Number.parseInt(env('APP_VERSION_CODE') ?? '1', 10);

  return {
    ...config,
    name: 'MileSnap',
    slug: 'milesnap',
    version: env('APP_VERSION_NAME') ?? '1.0.0',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: 'milesnap',
    userInterfaceStyle: 'automatic',
    platforms: ['android', 'ios', 'web'],
    android: {
      package: androidPackage,
      versionCode: Number.isFinite(versionCode) ? versionCode : 1,
      adaptiveIcon: {
        backgroundColor: PAINT,
        foregroundImage: './assets/images/android-icon-foreground.png',
        monochromeImage: './assets/images/android-icon-monochrome.png',
      },
      // Only what the features need. Image picker and location pull in more by default.
      permissions: ['android.permission.CAMERA', 'android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION'],
      blockedPermissions: [
        'android.permission.RECORD_AUDIO',
        'android.permission.ACCESS_BACKGROUND_LOCATION',
        'android.permission.FOREGROUND_SERVICE_LOCATION',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.SYSTEM_ALERT_WINDOW',
        // Reminders are made on the phone; nothing is pushed from a server.
        'com.google.android.c2dm.permission.RECEIVE',
      ],
    },
    ios: {
      bundleIdentifier: env('APP_IOS_BUNDLE_ID') ?? DEFAULT_APP_ID,
      buildNumber: String(Number.isFinite(versionCode) ? versionCode : 1),
      supportsTablet: true,
      config: {
        // Only standard HTTPS, so App Store Connect does not ask on every upload.
        usesNonExemptEncryption: false,
      },
    },
    web: {
      output: 'single',
      favicon: './assets/images/favicon.png',
    },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          backgroundColor: PAINT,
          image: './assets/images/splash-icon.png',
          imageWidth: 150,
        },
      ],
      'expo-sqlite',
      'expo-localization',
      'expo-sharing',
      [
        'expo-image-picker',
        {
          cameraPermission: 'MileSnap uses the camera to photograph receipts.',
          photosPermission: 'MileSnap reads the photos you pick to scan receipts.',
          microphonePermission: false,
        },
      ],
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'MileSnap uses your location while a trip is running to measure the distance driven.',
          isAndroidBackgroundLocationEnabled: false,
          isAndroidForegroundServiceEnabled: false,
        },
      ],
      [
        'rn-mlkit-ocr',
        {
          // Latin model only, bundled in the app so OCR works offline from first launch.
          ocrModels: ['latin'],
          ocrUseBundled: true,
        },
      ],
      [
        'react-native-google-mobile-ads',
        {
          androidAppId: env('ADMOB_ANDROID_APP_ID') ?? ADMOB_SAMPLE_APP_ID,
          iosAppId: env('ADMOB_IOS_APP_ID') ?? ADMOB_SAMPLE_APP_ID_IOS,
          // Keep the SDK quiet until UMP consent has been gathered.
          delayAppMeasurementInit: true,
          optimizeInitialization: true,
          optimizeAdLoading: true,
        },
      ],
      [
        'expo-build-properties',
        {
          android: {
            enableMinifyInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
            extraProguardRules: [
              '# Google Mobile Ads / UMP ship consumer rules; these keep reflection-loaded mediation metadata.',
              '-keep class com.google.android.gms.ads.** { *; }',
              '-keep class com.google.android.ump.** { *; }',
              '# ML Kit text recognition loads its model classes by name.',
              '-keep class com.google.mlkit.** { *; }',
              '-dontwarn com.google.mlkit.**',
            ].join('\n'),
          },
        },
      ],
      [
        'expo-notifications',
        {
          color: PAINT,
          // Local reminders only. The push entitlement would also stop installs signed with a free Apple ID.
          enableRemoteNotifications: false,
        },
      ],
      '@react-native-community/datetimepicker',
      './plugins/withReleaseSigning',
      './plugins/withReleaseShrinking',
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      ads: {
        // Empty values fall back to Google test units at runtime (see src/ads/config.ts).
        bannerUnitId: env('ADMOB_BANNER_UNIT_ID') ?? '',
        interstitialUnitId: env('ADMOB_INTERSTITIAL_UNIT_ID') ?? '',
        rewardedUnitId: env('ADMOB_REWARDED_UNIT_ID') ?? '',
        usingSampleAppId: !env('ADMOB_ANDROID_APP_ID'),
      },
      adsIos: {
        bannerUnitId: env('ADMOB_IOS_BANNER_UNIT_ID') ?? '',
        interstitialUnitId: env('ADMOB_IOS_INTERSTITIAL_UNIT_ID') ?? '',
        rewardedUnitId: env('ADMOB_IOS_REWARDED_UNIT_ID') ?? '',
        usingSampleAppId: !env('ADMOB_IOS_APP_ID'),
      },
      privacyPolicyUrl: env('PRIVACY_POLICY_URL') ?? '',
      supportEmail: env('SUPPORT_EMAIL') ?? '',
    },
  };
};

import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * All identity and monetization values come from the environment (.env, CI secrets).
 * Nothing production-specific is committed: with no env set, the app builds with
 * Google's public sample AdMob IDs, which only ever serve test ads.
 */

// Google's documented sample App ID. Safe to ship in source; never earns or risks an account.
const ADMOB_SAMPLE_APP_ID = 'ca-app-pub-3940256099942544~3347511713';

// Placeholder until the real applicationId is chosen. It is permanent after the first Play upload.
const DEFAULT_ANDROID_PACKAGE = 'com.milesnap.app';

function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const androidPackage = env('APP_ANDROID_PACKAGE') ?? DEFAULT_ANDROID_PACKAGE;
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
    platforms: ['android', 'web'],
    android: {
      package: androidPackage,
      versionCode: Number.isFinite(versionCode) ? versionCode : 1,
      adaptiveIcon: {
        backgroundColor: '#171721',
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
      ],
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
          backgroundColor: '#171721',
          image: './assets/images/splash-icon.png',
          imageWidth: 120,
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
      '@react-native-community/datetimepicker',
      './plugins/withReleaseSigning',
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
      privacyPolicyUrl: env('PRIVACY_POLICY_URL') ?? '',
      supportEmail: env('SUPPORT_EMAIL') ?? '',
    },
  };
};

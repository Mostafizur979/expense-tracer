import type { ConfigContext, ExpoConfig } from 'expo/config';

const PLACEHOLDER_ID = 'com.example.expensetracker';

/** Static values live in app.json. This file only adds what depends on the build variant. */
export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = process.env.APP_VARIANT ?? 'development';
  const isDev = variant === 'development';
  const id = config.android?.package ?? PLACEHOLDER_ID;

  if (variant === 'production' && id === PLACEHOLDER_ID) {
    throw new Error('Choose the final app ID in app.json before a production build (docs/DECISIONS.md, Q-05).');
  }

  if (variant === 'production' && !config.extra?.privacyUrl) {
    throw new Error('Publish the privacy policy and set extra.privacyUrl in app.json (docs/RELEASE_GUIDE.md, step 4).');
  }

  const variantId = isDev ? `${id}.dev` : id;
  return {
    ...config,
    name: isDev ? `${config.name} (Dev)` : config.name!,
    slug: config.slug!,
    ios: { ...config.ios, bundleIdentifier: variantId },
    android: {
      ...config.android,
      package: variantId,
      // Only React Native's developer menu draws over other apps.
      ...(!isDev && { blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW'] }),
    },
    // The browser is a development preview only and is never shipped (D-17).
    platforms: isDev ? config.platforms : ['ios', 'android'],
    plugins: [...(config.plugins ?? []), ['expo-dev-client', { addGeneratedScheme: isDev }]],
  };
};

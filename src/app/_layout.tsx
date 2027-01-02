import { type ErrorBoundaryProps, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Button } from '@/components/common/button';
import { FeedbackHost } from '@/components/common/feedback-host';
import { MessageState } from '@/components/common/message-state';
import { Text } from '@/components/common/text';
import { enableBackgroundSync } from '@/features/auth/background-sync';
import { isFirebaseConfigured, rebuild, startSession } from '@/features/auth/session';
import { useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';
import { useSession } from '@/store/session';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

SplashScreen.preventAutoHideAsync();

function Failure({ body, onRetry, onRebuild }: { body: string; onRetry: () => void; onRebuild?: () => void }) {
  const t = useT();
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background }}>
      <MessageState icon="error" title={t('error.title')} body={body} action={{ label: t('common.retry'), onPress: onRetry }} />
      {onRebuild && (
        <View style={{ padding: space.xl, gap: space.m }}>
          <Text align="center" color="textSecondary">
            {t('error.rebuildBody')}
          </Text>
          <Button kind="outline" label={t('error.rebuild')} onPress={onRebuild} />
        </View>
      )}
    </View>
  );
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const t = useT();
  return <Failure body={t('error.body')} onRetry={retry} />;
}

export default function RootLayout() {
  const t = useT();
  const { colors } = useTheme();
  const load = usePreferences((s) => s.load);
  const status = useSession((s) => s.status);
  const unreadable = useSession((s) => s.unreadable);
  const [preferences, setPreferences] = useState<'loading' | 'ready' | 'failed'>('loading');

  const start = useCallback(
    () =>
      load().then(
        () => {
          setPreferences('ready');
          return startSession();
        },
        (error: unknown) => {
          console.error('Startup failed', error);
          setPreferences('failed');
        }
      ),
    [load]
  );

  useEffect(() => {
    start();
    enableBackgroundSync().catch((error: unknown) => console.warn('Background sync is unavailable', error));
  }, [start]);

  const failed = preferences === 'failed' || status === 'failed';
  const loading = !failed && (preferences === 'loading' || status === 'loading');
  useEffect(() => {
    if (!loading) void SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;
  if (failed) {
    const canRebuild = unreadable && isFirebaseConfigured();
    return <Failure body={t('error.start')} onRetry={start} onRebuild={canRebuild ? rebuild : undefined} />;
  }

  const signedIn = status === 'signedIn';
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style={colors.onHero === '#FFFFFF' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        {/* Also open before signing in. */}
        <Stack.Screen name="author" options={{ animation: 'slide_from_right' }} />
      </Stack>
      <FeedbackHost />
    </GestureHandlerRootView>
  );
}

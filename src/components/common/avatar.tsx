import { Image } from 'expo-image';
import { View } from 'react-native';

import { useLocalImage } from '@/services/storage/use-local-image';
import { motion, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';

type Props = {
  /** Attachment ID, to fetch a photo that was added on another device. */
  id?: string | null;
  fileName: string | null | undefined;
  size?: number;
  /** On light surfaces instead of the colored header. */
  tinted?: boolean;
};

export function Avatar({ id, fileName, size = 52, tinted = false }: Props) {
  const { colors } = useTheme();
  const uri = useLocalImage(id, fileName);
  const circle = { width: size, height: size, borderRadius: radius.pill, backgroundColor: tinted ? colors.primarySoft : colors.onHero } as const;
  if (uri) return <Image source={{ uri }} style={circle} contentFit="cover" transition={motion.standard} />;
  return (
    <View style={[circle, { alignItems: 'center', justifyContent: 'center' }]}>
      <Icon name="person" size={size / 2} color={tinted ? 'primary' : 'hero'} />
    </View>
  );
}

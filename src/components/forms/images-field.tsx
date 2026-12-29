import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ButtonRow } from '@/components/common/button';
import { Icon } from '@/components/common/icon';
import { IconButton } from '@/components/common/icon-button';
import { Text } from '@/components/common/text';
import { Touchable } from '@/components/common/touchable';
import { type AttachmentRow, MAX_IMAGES, type StagedImage } from '@/database/repositories/attachments';
import { useTask } from '@/hooks/use-task';
import { useT } from '@/i18n';
import { discardImage, pickImage } from '@/services/storage/images';
import { useLocalImage } from '@/services/storage/use-local-image';
import { notify } from '@/store/feedback';
import { motion, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Shown = { id: string; fileName: string | null };

function Thumbnail({ image, onOpen }: { image: Shown; onOpen: (uri: string) => void }) {
  const t = useT();
  const { colors } = useTheme();
  const uri = useLocalImage(image.id, image.fileName);
  const size = { width: 72, height: 72, borderRadius: radius.control } as const;
  if (!uri) {
    return (
      <View style={[size, { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.divider }]} accessibilityLabel={t('image.waiting')}>
        <Icon name="image" color="textSecondary" />
      </View>
    );
  }
  return (
    <Touchable scaleTo={0.93} onPress={() => onOpen(uri)} accessibilityRole="imagebutton" accessibilityLabel={t('image.open')}>
      <Image source={{ uri }} style={size} contentFit="cover" transition={motion.standard} />
    </Touchable>
  );
}

/** Thumbnails that open full screen. */
export function ImageStrip({ images, onRemove }: { images: readonly Shown[]; onRemove?: (id: string) => void }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
      {images.map((image) => (
        <View key={image.id} style={{ alignItems: 'center' }}>
          <Thumbnail image={image} onOpen={setOpen} />
          {onRemove && <IconButton icon="delete" label={t('image.remove')} color="danger" onPress={() => onRemove(image.id)} />}
        </View>
      ))}
      <Modal visible={open !== null} animationType="fade" onRequestClose={() => setOpen(null)}>
        <View style={{ flex: 1, backgroundColor: '#000000', paddingTop: insets.top }}>
          <IconButton icon="close" label={t('common.close')} color="onPhoto" onPress={() => setOpen(null)} />
          {open && <Image source={{ uri: open }} style={{ flex: 1 }} contentFit="contain" />}
        </View>
      </Modal>
    </View>
  );
}

type Props = {
  existing: readonly AttachmentRow[];
  staged: readonly StagedImage[];
  onStaged: (images: StagedImage[]) => void;
  onRemoveExisting: (id: string) => void;
};

export function ImagesField({ existing, staged, onStaged, onRemoveExisting }: Props) {
  const t = useT();
  const { busy, run } = useTask();
  const images: Shown[] = [
    ...existing.map((i) => ({ id: i.id, fileName: i.local_path })),
    ...staged.map((i) => ({ id: i.id, fileName: i.fileName })),
  ];
  const add = (source: 'camera' | 'library') =>
    run(async () => {
      const picked = await pickImage(source);
      if (picked.ok) onStaged([...staged, picked.image]);
      else if (picked.reason !== 'cancelled') notify(t(`image.${picked.reason}`));
    });
  const remove = (id: string) => {
    const mine = staged.find((i) => i.id === id);
    if (!mine) return onRemoveExisting(id);
    discardImage(mine);
    onStaged(staged.filter((i) => i !== mine));
  };
  return (
    <View style={{ gap: space.s }}>
      <Text variant="label" color="textSecondary">
        {t('field.receipts')}
      </Text>
      <ImageStrip images={images} onRemove={remove} />
      {images.length < MAX_IMAGES && (
        <ButtonRow>
          {[
            <Button key="camera" size="small" kind="secondary" icon="camera" label={t('image.camera')} disabled={busy} onPress={() => add('camera')} />,
            <Button key="library" size="small" kind="secondary" icon="image" label={t('image.library')} disabled={busy} onPress={() => add('library')} />,
          ]}
        </ButtonRow>
      )}
    </View>
  );
}

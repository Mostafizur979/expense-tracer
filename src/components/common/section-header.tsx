import { View } from 'react-native';

import { Button } from './button';
import { Text } from './text';

/** Title of a card or section, with an optional link at the end. */
export function SectionHeader({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: action ? 48 : undefined }}>
      <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
        {title}
      </Text>
      {action && <Button kind="ghost" size="small" label={action.label} onPress={action.onPress} />}
    </View>
  );
}

import { useState } from 'react';
import { View } from 'react-native';

import { EntityIcon } from '@/components/common/entity-icon';
import { ListRow } from '@/components/common/list-row';
import { Sheet } from '@/components/common/sheet';
import { Text } from '@/components/common/text';

import { PickerButton } from './field-frame';

export type Option<T extends string> = {
  value: T;
  label: string;
  detail?: string;
  icon?: string;
  color?: string;
  /** Options with the same section are listed together under this heading. */
  section?: string;
};

type Props<T extends string> = {
  label: string;
  value: T | null;
  options: readonly Option<T>[];
  onChange: (value: T | null) => void;
  placeholder: string;
  /** Adds a first row that clears the choice. */
  clearLabel?: string;
  error?: string;
};

export function SelectField<T extends string>({ label, value, options, onChange, placeholder, clearLabel, error }: Props<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  const choose = (next: T | null) => {
    onChange(next);
    setOpen(false);
  };
  const sections = [...new Set(options.map((o) => o.section))];
  return (
    <>
      <PickerButton
        label={label}
        value={selected?.label ?? placeholder}
        empty={!selected}
        icon="down"
        error={error}
        leading={selected?.icon && <EntityIcon icon={selected.icon} color={selected.color} size={28} />}
        onPress={() => setOpen(true)}
      />
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        {clearLabel && <ListRow title={clearLabel} selected={!selected} onPress={() => choose(null)} />}
        {sections.map((section) => (
          <View key={section ?? ''}>
            {section && (
              <Text variant="label" color="textSecondary">
                {section}
              </Text>
            )}
            {options
              .filter((o) => o.section === section)
              .map((o) => (
                <ListRow
                  key={o.value}
                  title={o.label}
                  subtitle={o.detail}
                  leading={o.icon && <EntityIcon icon={o.icon} color={o.color} size={36} />}
                  selected={o.value === value}
                  onPress={() => choose(o.value)}
                />
              ))}
          </View>
        ))}
      </Sheet>
    </>
  );
}

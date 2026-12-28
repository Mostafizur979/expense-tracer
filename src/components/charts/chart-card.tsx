import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { Card } from '@/components/common/card';
import { IconButton } from '@/components/common/icon-button';
import { MoneyText } from '@/components/common/money-text';
import { Text } from '@/components/common/text';
import type { Minor } from '@/domain/money';
import { useT } from '@/i18n';
import { space } from '@/theme/tokens';

export type Series = { label: string; color: string };
export type TableRow = { label: string; values: readonly Minor[] };

type Props = {
  title: string;
  series: readonly Series[];
  /** The figures behind the drawing, as a table and for screen readers. */
  rows: readonly TableRow[];
  /** Receives the width there is to draw in. */
  children: (width: number) => ReactNode;
};

/** A chart with its legend and the same figures as a table. */
export function ChartCard({ title, series, rows, children }: Props) {
  const t = useT();
  const [table, setTable] = useState(false);
  const [width, setWidth] = useState(0);
  return (
    <Card style={{ gap: space.m }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
          {title}
        </Text>
        <IconButton icon={table ? 'reports' : 'table'} color="primary" label={t(table ? 'chart.showChart' : 'chart.showTable')} onPress={() => setTable(!table)} />
      </View>
      {series.length > 1 && !table && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.l }}>
          {series.map((s) => (
            <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: s.color }} />
              <Text variant="caption">{s.label}</Text>
            </View>
          ))}
        </View>
      )}
      {table ? (
        <View style={{ gap: space.s }}>
          <Cells label="" cells={series.map((s) => <Text key={s.label} variant="caption" align="right" color="textSecondary">{s.label}</Text>)} />
          {rows.map((row) => (
            <Cells
              key={row.label}
              label={row.label}
              cells={row.values.map((value, i) => <MoneyText key={i} variant="label" align="right" value={value} numberOfLines={1} adjustsFontSizeToFit />)}
            />
          ))}
        </View>
      ) : (
        <View accessible accessibilityRole="image" accessibilityLabel={`${title}. ${t('chart.hint')}`} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          {width > 0 && children(width)}
        </View>
      )}
    </Card>
  );
}

function Cells({ label, cells }: { label: string; cells: ReactNode[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.s }}>
      <Text variant="label" color="textSecondary" style={{ flex: 1 }}>
        {label}
      </Text>
      {cells.map((cell, i) => (
        <View key={i} style={{ flex: 1.2 }}>
          {cell}
        </View>
      ))}
    </View>
  );
}

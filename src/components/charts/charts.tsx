import { useState } from 'react';
import { View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';

import { MoneyText } from '@/components/common/money-text';
import { Text } from '@/components/common/text';
import { type Minor, shortAmount } from '@/domain/money';
import { axisStep } from '@/domain/periods';
import { useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';
import { useSession } from '@/store/session';
import { fontStyle } from '@/theme/fonts';
import { CHART_COLORS, motion, space, TEXT_STYLES } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { ChartCard } from './chart-card';

/* The only file that knows the chart library (D-15). Amounts become fractions here, for drawing only. */

const HEIGHT = 160;
const AXIS_WIDTH = 52;
const units = (value: number) => value / 100;

/** What both charts share: quiet lines, short amounts on the axis, and the user's font. */
function useAxes() {
  const { colors } = useTheme();
  const font = usePreferences((s) => s.font);
  const language = usePreferences((s) => s.language);
  const currency = useSession((s) => s.currency);
  const text = { ...fontStyle(font, 400), color: colors.textSecondary, fontSize: TEXT_STYLES.caption.size - 1 };
  return {
    text,
    common: {
      height: HEIGHT,
      yAxisLabelWidth: AXIS_WIDTH,
      yAxisTextStyle: text,
      xAxisLabelTextStyle: { ...text, textAlign: 'center' as const },
      formatYLabel: (value: string) => shortAmount(Number(value), { currency, digits: language === 'bn' ? 'bangla' : 'latin' }),
      yAxisThickness: 0,
      xAxisThickness: 1,
      xAxisColor: colors.divider,
      rulesColor: colors.divider,
      rulesType: 'solid' as const,
      disableScroll: true,
      isAnimated: true,
      animationDuration: motion.standard * 2,
    },
  };
}

export type BarGroup = { label: string; title: string; income: Minor; expense: Minor };

/** Income and expense side by side. A tap on a group shows its amounts. */
export function IncomeExpenseChart({ title, groups }: { title: string; groups: readonly BarGroup[] }) {
  const t = useT();
  const { scheme } = useTheme();
  const { common } = useAxes();
  const [chosen, setChosen] = useState<number | null>(null);
  const colors = CHART_COLORS[scheme];
  const series = [
    { label: t('type.income'), color: colors.income },
    { label: t('type.expense'), color: colors.expense },
  ];
  // Corrections can leave a slightly negative total in a part, which is drawn as nothing.
  const highest = Math.max(1, ...groups.flatMap((g) => [units(g.income), units(g.expense)]));
  const step = axisStep(highest);
  const sections = Math.max(1, Math.ceil(highest / step));
  const picked = chosen === null ? undefined : groups[chosen];
  return (
    <ChartCard title={title} series={series} rows={groups.map((g) => ({ label: g.title, values: [g.income, g.expense] }))}>
      {(width) => {
        const slot = (width - AXIS_WIDTH - space.s) / groups.length;
        const bar = Math.min(18, Math.max(4, slot * 0.32));
        const between = 2;
        const gap = slot - bar * 2 - between;
        return (
          <View style={{ gap: space.s }}>
            <BarChart
              {...common}
              data={groups.flatMap((g, i) => {
                const shared = { onPress: () => setChosen(i === chosen ? null : i), opacity: 1 };
                const faded = chosen !== null && chosen !== i ? '55' : '';
                return [
                  { ...shared, value: Math.max(0, units(g.income)), frontColor: g.income > 0 ? colors.income + faded : 'transparent', spacing: between, label: g.label, labelWidth: slot, labelTextStyle: { ...common.xAxisLabelTextStyle, width: slot, marginLeft: -(slot - bar * 2 - between) / 2 } },
                  { ...shared, value: Math.max(0, units(g.expense)), frontColor: g.expense > 0 ? colors.expense + faded : 'transparent', spacing: gap },
                ];
              })}
              barWidth={bar}
              barBorderTopLeftRadius={4}
              barBorderTopRightRadius={4}
              initialSpacing={gap / 2}
              endSpacing={0}
              width={width - AXIS_WIDTH}
              maxValue={step * sections}
              stepValue={step}
              noOfSections={sections}
            />
            <Picked empty={t('chart.tap')} title={picked?.title} values={picked && [picked.income, picked.expense]} names={series.map((s) => s.label)} />
          </View>
        );
      }}
    </ChartCard>
  );
}

function Picked({ empty, title, values, names }: { empty: string; title?: string; values?: readonly Minor[]; names: readonly string[] }) {
  if (!values) {
    return (
      <Text variant="caption" color="textSecondary" align="center">
        {empty}
      </Text>
    );
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.m }}>
      <Text variant="caption" weight={700}>
        {title}
      </Text>
      {values.map((value, i) => (
        <View key={names[i]} style={{ flexDirection: 'row', gap: space.xs }}>
          <Text variant="caption" color="textSecondary">
            {names[i]}
          </Text>
          <MoneyText variant="caption" weight={700} value={value} />
        </View>
      ))}
    </View>
  );
}

export type LinePoint = { label: string; title: string; value: Minor };

/** How one amount developed. The axis need not start at zero, because the line shows change, not size. */
export function TrendChart({ title, name, points }: { title: string; name: string; points: readonly LinePoint[] }) {
  const t = useT();
  const { scheme, colors: theme } = useTheme();
  const { common } = useAxes();
  const [chosen, setChosen] = useState<number | null>(null);
  const color = CHART_COLORS[scheme].income;
  const values = points.map((p) => units(p.value));
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const step = axisStep(Math.max(high - low, Math.abs(high) * 0.04));
  const base = Math.floor(low / step) * step;
  const sections = Math.max(1, Math.ceil((high - base) / step));
  const picked = chosen === null ? undefined : points[chosen];
  return (
    <ChartCard title={title} series={[{ label: name, color }]} rows={points.map((p) => ({ label: p.title, values: [p.value] }))}>
      {(width) => {
        const slot = (width - AXIS_WIDTH - space.s) / points.length;
        return (
          <View style={{ gap: space.s }}>
            <LineChart
              {...common}
              data={points.map((p, i) => ({
                value: units(p.value),
                label: p.label,
                onPress: () => setChosen(i === chosen ? null : i),
                dataPointRadius: i === chosen ? 6 : 4,
              }))}
              color={color}
              thickness={2}
              dataPointsColor={color}
              focusedDataPointColor={theme.primary}
              dataPointsWidth={24}
              dataPointsHeight={24}
              spacing={slot}
              initialSpacing={slot / 2}
              endSpacing={0}
              width={width - AXIS_WIDTH}
              yAxisOffset={base}
              maxValue={step * sections}
              stepValue={step}
              noOfSections={sections}
            />
            <Picked empty={t('chart.tap')} title={picked?.title} values={picked && [picked.value]} names={[name]} />
          </View>
        );
      }}
    </ChartCard>
  );
}

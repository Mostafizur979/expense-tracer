import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, ButtonRow } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { Icon } from '@/components/common/icon';
import { ListRow } from '@/components/common/list-row';
import { MessageState } from '@/components/common/message-state';
import { SectionHeader } from '@/components/common/section-header';
import { Text } from '@/components/common/text';
import { Screen } from '@/components/layout/screen';
import { readHistory } from '@/database/repositories/history';
import { formatDate, toLocalDate } from '@/domain/dates';
import { sumLines } from '@/domain/ledger';
import { minor } from '@/domain/money';
import { usePost } from '@/hooks/use-post';
import { useTask } from '@/hooks/use-task';
import { type TextKey, useDigits, useMoney, useName, useT } from '@/i18n';
import { syncNow } from '@/services/synchronization';
import { type ConflictRow, currentVersion, dismissConflict, keepMine, readSuperseded } from '@/services/synchronization/conflicts';
import { retryBlocked } from '@/services/synchronization/push';
import { notify } from '@/store/feedback';
import { usePreferences } from '@/store/preferences';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

import { lastSynced, useSyncStatus } from './use-sync-status';

export function SyncScreen() {
  const t = useT();
  const db = useDb();
  const digits = useDigits();
  const money = useMoney();
  const format = usePreferences((s) => s.dateFormat);
  const { busy, run } = useTask();
  const status = useSyncStatus();
  const name = useName();
  const last = Number(useLive(lastSynced).rows?.[0]?.value ?? 0);
  const at = new Date(last);
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  const off = status.phase === 'off';

  return (
    <Screen title={t('sync.title')} leave="back">
      <Card style={{ gap: space.l }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <Icon name={status.icon} size={36} color={status.phase === 'idle' ? 'income' : status.phase === 'syncing' ? 'primary' : 'warning'} />
          <View style={{ flex: 1 }}>
            <Text variant="heading" accessibilityLiveRegion="polite">
              {status.text}
            </Text>
            <Text variant="caption" color="textSecondary">
              {last ? digits(t('sync.last', { date: formatDate(toLocalDate(at), format), time })) : t(off ? 'sync.offHint' : 'sync.never')}
            </Text>
          </View>
        </View>
        <View>
          <Text variant="label" color="textSecondary">
            {digits(t('sync.changes', { count: status.waiting }))}
          </Text>
          <Text variant="label" color="textSecondary">
            {digits(t('sync.images', { count: status.images }))}
          </Text>
        </View>
        {status.phase === 'deleting' && <Button kind="danger" label={t('delete.finish')} onPress={() => router.push('/delete-account')} />}
        {!off && status.phase !== 'deleting' && <Button icon="sync" label={t('sync.now')} loading={busy || status.phase === 'syncing'} onPress={() => run(syncNow)} />}
      </Card>

      {status.review > 0 && (
        <Card style={{ gap: space.s }}>
          <SectionHeader title={t('sync.review')} />
          {status.questions.map((row) => (
            <Question key={row.id} row={row} />
          ))}
          {status.oddities.map((a) => (
            <ListRow
              key={`${a.kind}${a.entity_id}`}
              title={t(`anomaly.${a.kind}`, { name: name(a.name) })}
              subtitle={t(`anomaly.${a.kind}.hint`, { amount: money(minor(Math.abs(a.amount))) })}
              leading={<Icon name="review" color="warning" />}
              chevron
              onPress={() =>
                a.kind === 'overpaid_loan'
                  ? router.push({ pathname: '/loan/[id]', params: { id: a.entity_id } })
                  : router.push({ pathname: '/account/[id]', params: { id: a.entity_id } })
              }
            />
          ))}
          {status.problems.length > 0 && <Text color="danger">{t('integrity.problem', { list: status.problems.join(', ') })}</Text>}
          {status.refused.length > 0 && (
            <View style={{ gap: space.s }}>
              <Text>{digits(t('sync.refused', { count: status.refused.length }))}</Text>
              <Button
                size="small"
                kind="secondary"
                label={t('common.retry')}
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    await retryBlocked(db);
                    await syncNow();
                  })
                }
              />
            </View>
          )}
        </Card>
      )}
      {status.review === 0 && (
        <Card>
          <MessageState icon="check" title={t('sync.nothing')} />
        </Card>
      )}
    </Screen>
  );
}

const first = (json: string | null) => Object.entries(JSON.parse(json ?? '{}') as Record<string, unknown>)[0] ?? ['', ''];

function Question({ row }: { row: ConflictRow }) {
  const t = useT();
  const db = useDb();
  const money = useMoney();
  const post = usePost();
  const { busy, run } = useTask();
  const [theirs, setTheirs] = useState<string>();
  const edit = row.kind === 'superseded_edit' ? readSuperseded(row) : null;
  const originalId = edit?.originalId;

  useEffect(() => {
    if (!originalId) return;
    currentVersion(db, originalId).then(
      (v) => setTheirs(v ? money(readHistory(v).amount) : t('review.deleted')),
      () => setTheirs('')
    );
    // The texts depend only on the language, which cannot change while this screen is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, originalId]);

  const dismiss = () => run(() => dismissConflict(db, row.id));
  const useMine = () =>
    run(async () => {
      const result = await post((confirmed) => keepMine(db, randomUUID(), row, confirmed));
      if ('id' in result) notify(t('common.saved'));
      else if (result.error) notify(result.error, 'error');
    });

  if (!edit) {
    const [field, mine] = first(row.mine);
    const known = ['name', 'fullName', 'color', 'icon', 'note', 'dueDate', 'phone', 'limitMinor'].includes(field);
    const show = (value: unknown) => (field === 'limitMinor' && typeof value === 'number' ? money(minor(value)) : String(value ?? '–'));
    const body =
      row.kind === 'invalid_remote'
        ? t('review.invalidBody')
        : t('review.fieldBody', { field: known ? t(`review.field.${field}` as TextKey) : field, mine: show(mine), theirs: show(first(row.theirs)[1]) });
    return (
      <View style={{ gap: space.s, paddingVertical: space.s }}>
        <Text weight={600}>{t(row.kind === 'invalid_remote' ? 'review.invalid' : 'review.field')}</Text>
        <Text variant="label" color="textSecondary">
          {body}
        </Text>
        <Button size="small" kind="secondary" label={t('review.ok')} disabled={busy} onPress={dismiss} />
      </View>
    );
  }
  const mine = edit.wanted ? money(sumLines(edit.wanted.lines.filter((l) => l.amount > 0))) : t('review.deleted');
  return (
    <View style={{ gap: space.s, paddingVertical: space.s }}>
      <Text weight={600}>{t('review.superseded')}</Text>
      <Text variant="label" color="textSecondary">
        {t('review.supersededBody', { mine, theirs: theirs ?? '…' })}
      </Text>
      <ButtonRow>
        {[
          <Button key="theirs" size="small" kind="outline" label={t('review.keepTheirs')} disabled={busy} onPress={dismiss} />,
          <Button key="mine" size="small" kind="primary" label={t('review.useMine')} loading={busy} onPress={useMine} />,
        ]}
      </ButtonRow>
    </View>
  );
}

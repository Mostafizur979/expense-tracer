import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Linking, View } from 'react-native';

import photo from '@/assets/images/author.jpg';
import { Button, ButtonRow } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { EntityIcon } from '@/components/common/entity-icon';
import { ListRow } from '@/components/common/list-row';
import { SectionHeader } from '@/components/common/section-header';
import { Text } from '@/components/common/text';
import { Screen } from '@/components/layout/screen';
import { AUTHOR_NAME, AWARDS, EDUCATION, JOB, LINKS, PROJECTS, SKILLS } from '@/constants/author';
import { useDigits, useT } from '@/i18n';
import { notify } from '@/store/feedback';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const PHOTO = 128;

export function AuthorScreen() {
  const t = useT();
  const digits = useDigits();
  const { colors } = useTheme();
  const open = (url: string) => void Linking.openURL(url).catch(() => notify(t('author.linkFailed'), 'error'));
  return (
    <Screen title={t('author.title')} leave="back">
      <Card style={{ alignItems: 'center', gap: space.m }}>
        <View style={{ padding: 4, borderRadius: radius.pill, borderWidth: 3, borderColor: colors.primary }}>
          <Image
            source={photo}
            style={{ width: PHOTO, height: PHOTO, borderRadius: radius.pill, backgroundColor: '#FFFFFF' }}
            contentFit="cover"
            accessibilityLabel={t('author.photo', { name: AUTHOR_NAME })}
          />
        </View>
        <View style={{ alignItems: 'center', gap: space.xs }}>
          <Text variant="title" align="center">
            {AUTHOR_NAME}
          </Text>
          <Text variant="label" color="primary" align="center">
            {t('author.role')}
          </Text>
          <Text variant="caption" color="textSecondary" align="center">
            {t('author.place')}
          </Text>
        </View>
        <View style={{ alignSelf: 'stretch' }}>
          <ButtonRow>
            {LINKS.map(({ label, icon, url }) => (
              <Button key={url} size="small" kind="secondary" icon={icon} label={label} onPress={() => open(url)} />
            ))}
          </ButtonRow>
        </View>
      </Card>

      <Section title={t('author.summaryTitle')}>
        <Text>{t('author.summary')}</Text>
      </Section>

      <Section title={t('author.work')}>
        <ListRow
          title={t('author.job')}
          subtitle={`${JOB.company}\n${digits(t('author.jobSince', { year: JOB.since }))}`}
          leading={<EntityIcon icon="salary" color="blue" />}
        />
        {JOB.points.map((point) => (
          <View key={point} style={{ flexDirection: 'row', gap: space.s }}>
            <Text variant="label" color="primary">
              •
            </Text>
            <Text variant="label" style={{ flex: 1 }}>
              {t(point)}
            </Text>
          </View>
        ))}
      </Section>

      <Section title={t('author.projects')}>
        {PROJECTS.map(({ name, text, stack }) => (
          <View key={name} style={{ gap: space.xxs }}>
            <Text weight={600}>{name}</Text>
            <Text variant="label" weight={400}>
              {t(text)}
            </Text>
            <Text variant="caption" color="textSecondary">
              {stack}
            </Text>
          </View>
        ))}
      </Section>

      <Section title={t('author.skills')}>
        {SKILLS.map(({ title, names }) => (
          <View key={title} style={{ gap: space.s }}>
            <Text variant="label" color="textSecondary">
              {t(title)}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
              {names.map((name) => (
                <View key={name} style={{ paddingHorizontal: space.m, paddingVertical: space.xs, borderRadius: radius.pill, backgroundColor: colors.primarySoft }}>
                  <Text variant="label" color="primary">
                    {name}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </Section>

      <Section title={t('author.education')}>
        {EDUCATION.map(({ title, school, years, result }) => (
          <ListRow key={title} title={t(title)} subtitle={`${school}\n${digits(`${years} · ${result}`)}`} leading={<EntityIcon icon="education" color="indigo" />} />
        ))}
      </Section>

      <Section title={t('author.awards')}>
        {AWARDS.map(({ title, contest, year }) => (
          <ListRow key={title} title={t(title)} subtitle={`${contest}\n${digits(year)}`} leading={<EntityIcon icon="award" color="amber" />} />
        ))}
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={{ gap: space.m }}>
      <SectionHeader title={title} />
      {children}
    </Card>
  );
}

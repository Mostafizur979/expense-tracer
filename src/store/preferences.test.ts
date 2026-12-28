import { preferencesSchema, usePreferences } from './preferences';

const mockValues = new Map<string, string>();
jest.mock('@/database/device-store', () => ({
  deviceStore: {
    getItem: async (key: string) => mockValues.get(key) ?? null,
    setItem: async (key: string, value: string) => void mockValues.set(key, value),
  },
}));

beforeEach(() => mockValues.clear());

test('a change is stored and comes back after a restart', async () => {
  await usePreferences.getState().update({ palette: 'blue', mode: 'dark', fontScale: 1.3 });
  usePreferences.setState({ palette: 'teal', mode: 'system', fontScale: 1 });
  await usePreferences.getState().load();
  expect(usePreferences.getState()).toMatchObject({ palette: 'blue', mode: 'dark', fontScale: 1.3 });
});

test('an unknown value falls back alone', () => {
  expect(preferencesSchema.parse({ palette: 'pink', mode: 'dark' })).toMatchObject({ palette: 'magenta', mode: 'dark' });
});

test('damaged storage gives the defaults', async () => {
  mockValues.set('preferences', '{broken');
  await usePreferences.getState().load();
  expect(usePreferences.getState()).toMatchObject({ palette: 'magenta', font: 'system' });
});

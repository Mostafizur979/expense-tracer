import { confirm, useFeedback } from './feedback';

const ask = (title: string) => confirm({ title, confirmLabel: 'Yes' });

test('resolves to the answer and keeps the text for the closing animation', async () => {
  const answer = ask('Delete?');
  expect(useFeedback.getState().asking).toBe(true);
  useFeedback.getState().request!.resolve(true);
  await expect(answer).resolves.toBe(true);
  expect(useFeedback.getState()).toMatchObject({ asking: false, request: { title: 'Delete?' } });
});

test('a new question answers the open one with no', async () => {
  const first = ask('First');
  const second = ask('Second');
  await expect(first).resolves.toBe(false);
  useFeedback.getState().request!.resolve(true);
  await expect(second).resolves.toBe(true);
});

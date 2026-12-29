import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { en } from '@/i18n/en';

import { ColorPicker } from './color-picker';

jest.mock('@/database/device-store', () => ({ deviceStore: { setItem: async () => {} } }));

const open = async (onChoose: (hex: string) => void) =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 740 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ColorPicker visible value="#D4145F" onClose={() => {}} onChoose={onChoose} />
    </SafeAreaProvider>
  );

test('a typed color code is chosen', async () => {
  const onChoose = jest.fn();
  await open(onChoose);
  await fireEvent.changeText(screen.getByLabelText(en['color.code']), 'ffdd00');
  await fireEvent.press(screen.getByText(en['color.use']));
  expect(onChoose).toHaveBeenCalledWith('#FFDD00');
});

test('an unfinished code is explained and cannot be used', async () => {
  const onChoose = jest.fn();
  await open(onChoose);
  await fireEvent.changeText(screen.getByLabelText(en['color.code']), '#FFD');
  expect(screen.getByText(en['color.codeError'])).toBeTruthy();
  await fireEvent.press(screen.getByText(en['color.use']));
  expect(onChoose).not.toHaveBeenCalled();
});

test('the hue can be changed with a screen reader', async () => {
  await open(() => {});
  const hue = screen.getByLabelText(en['color.hue']);
  const before = hue.props.accessibilityValue.now;
  await act(async () => fireEvent(hue, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } }));
  expect(screen.getByLabelText(en['color.hue']).props.accessibilityValue.now).toBe(before - 10);
});

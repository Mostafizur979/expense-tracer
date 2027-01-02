import { fireEvent, render, screen } from '@testing-library/react-native';

import { HoldButton } from './hold-button';

jest.mock('@/database/device-store', () => ({ deviceStore: {} }));

test('a tap does nothing; holding or a screen reader confirms', async () => {
  const onConfirm = jest.fn();
  await render(<HoldButton label="Delete" onConfirm={onConfirm} />);
  const button = screen.getByRole('button', { name: 'Delete' });
  await fireEvent.press(button);
  expect(onConfirm).not.toHaveBeenCalled();
  await fireEvent(button, 'longPress');
  expect(onConfirm).toHaveBeenCalledTimes(1);
  await fireEvent(button, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
  expect(onConfirm).toHaveBeenCalledTimes(2);
});

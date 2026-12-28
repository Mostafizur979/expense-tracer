import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from './button';

jest.mock('@/database/device-store', () => ({ deviceStore: {} }));

test('calls back once per tap, and not while loading or disabled', async () => {
  const onPress = jest.fn();
  const view = await render(<Button label="Save" onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(onPress).toHaveBeenCalledTimes(1);

  await view.rerender(<Button label="Save" onPress={onPress} loading />);
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByRole('button', { name: 'Save' })).toBeBusy();

  await view.rerender(<Button label="Save" onPress={onPress} disabled />);
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Save' })).toHaveStyle({ opacity: 0.45 });
  expect(onPress).toHaveBeenCalledTimes(1);
});

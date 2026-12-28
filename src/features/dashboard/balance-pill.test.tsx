import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { minor } from '@/domain/money';

import { BalancePill } from './balance-pill';

jest.mock('@/database/device-store', () => ({ deviceStore: {} }));

function Example() {
  const [visible, setVisible] = useState(false);
  return <BalancePill value={minor(123450)} visible={visible} onToggle={() => setVisible(!visible)} />;
}

test('the balance stays hidden until tapped, and hides again', async () => {
  await render(<Example />);
  expect(screen.queryByText('৳1,234.50')).toBeNull();
  await fireEvent.press(screen.getByText('Tap to see balance'));
  expect(screen.getByText('৳1,234.50')).toBeTruthy();
  await fireEvent.press(screen.getByText('৳1,234.50'));
  expect(screen.queryByText('৳1,234.50')).toBeNull();
});

import { fireEvent, render, screen } from '@testing-library/react-native';

import { AmountField } from './amount-field';

jest.mock('@/database/device-store', () => ({ deviceStore: {} }));

test('reports minor units and explains a wrong amount after leaving the field', async () => {
  const onChange = jest.fn();
  await render(<AmountField label="Amount" onChange={onChange} />);
  const input = screen.getByLabelText('Amount (৳)');

  await fireEvent.changeText(input, '1,250.5');
  expect(onChange).toHaveBeenLastCalledWith(125050);

  await fireEvent.changeText(input, '12.345');
  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(screen.queryByText(/two decimals/)).toBeNull();

  await fireEvent(input, 'blur');
  expect(screen.getByText(/two decimals/)).toBeTruthy();
});

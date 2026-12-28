import { toCsv } from './csv';
import { minor } from './money';

test('quotes, line breaks and Bangla survive, and formulas do not run', () => {
  const csv = toCsv([
    ['খাবার', 'a "b", c', 'two\nlines', null],
    ['=1+1', '+88017', '-5', '@x'],
    [{ amount: minor(-5) }, { amount: minor(123456) }, { amount: minor(0) }],
  ]);
  expect(csv).toBe('\uFEFFখাবার,"a ""b"", c","two\nlines",\r\n\'=1+1,\'+88017,\'-5,\'@x\r\n-0.05,1234.56,0.00\r\n');
});

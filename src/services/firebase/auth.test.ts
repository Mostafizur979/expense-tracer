import { AuthFailure, toAuthFailure } from './auth';

test.each([
  ['auth/user-not-found', 'credentials'],
  ['auth/wrong-password', 'credentials'],
  ['auth/network-request-failed', 'network'],
  ['auth/something-new', 'unknown'],
])('%s is shown as %s', (code, expected) => expect(toAuthFailure({ code }).code).toBe(expected));

test('keeps failures and survives anything thrown', () => {
  const failure = new AuthFailure('network');
  expect(toAuthFailure(failure)).toBe(failure);
  expect(toAuthFailure('text').code).toBe('unknown');
});

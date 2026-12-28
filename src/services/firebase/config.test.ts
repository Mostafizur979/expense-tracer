import { readFirebaseConfig } from './config';

const full = { apiKey: 'k', authDomain: 'd', projectId: 'p', appId: 'a' };

test('returns the configuration when complete', () => expect(readFirebaseConfig(full)).toEqual(full));
test('accepts an empty storage bucket', () => expect(readFirebaseConfig({ ...full, storageBucket: '' })).toMatchObject(full));
test('returns null when nothing is set', () => expect(readFirebaseConfig({ apiKey: '', appId: undefined })).toBeNull());
test('names what is missing', () => expect(() => readFirebaseConfig({ ...full, apiKey: '' })).toThrow(/apiKey/));

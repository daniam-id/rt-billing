import { expect, test } from '@playwright/test';
import { formatIDR } from '../src/lib/billing';

test('serialized monetary values keep cents beyond Number safe precision', () => {
  expect(formatIDR('9007199254740991.25')).toBe('Rp\u00a09.007.199.254.740.991,25');
  expect(formatIDR('0.005')).toBe('Rp\u00a00,005');
});

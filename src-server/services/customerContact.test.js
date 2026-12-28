import { expect, it } from 'vitest';
import { parseContact } from './customerContact.js';

it('accepts formatted numbers and trims emails without copying other fields', () => {
  expect(parseContact({ phone: '+44 20 7946 0000', email: ' buyer@example.org ', extra: true }))
    .toEqual({ phone: '+44 20 7946 0000', email: 'buyer@example.org' });
});
it('rejects malformed contacts and link parameters', () => {
  for (const phone of ['123', 'javascript:foo', '1+23456789', {}, null]) expect(parseContact({ phone, email: '' })).toBeNull();
  for (const email of ['bad', 'test@example.org?bcc=x', 'test@example.org\ncc:x']) expect(parseContact({ email, phone: '' })).toBeNull();
});

import { describe, expect, it } from 'vitest';
import {
  extractPlatformaParams,
  isPlatformaOfdUrl,
} from '../../src/adapters/receipt/ofd-link/parseOfdLink';

describe('ofd link', () => {
  it('detects platforma urls', () => {
    expect(isPlatformaOfdUrl('https://lk.platformaofd.ru/web/noauth/cheque?fn=1&fp=2&i=3')).toBe(
      true,
    );
    expect(isPlatformaOfdUrl('https://example.com')).toBe(false);
  });

  it('extracts params', () => {
    const p = extractPlatformaParams(
      'https://lk.platformaofd.ru/web/noauth/cheque/id?id=179136070567&date=1796144806000&fp=2616226974&docTypeId=3&fnSn=7384440800486816',
    );
    expect(p.id).toBe('179136070567');
    expect(p.fnSn).toBe('7384440800486816');
    expect(p.fp).toBe('2616226974');
  });
});

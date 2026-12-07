import { describe, expect, it } from 'vitest';
import {
  formatDeaconName,
  formatDeaconNameParts,
  normalizeDeaconProfileNames,
  stripDeaconTitlePrefix,
} from '../src/index.js';

describe('Deacon Ecclesiastical Title Formatting Utility', () => {
  it('prepends Dn. to unprefixed English deacon names', () => {
    expect(formatDeaconName('Temesgen')).toBe('Dn. Temesgen');
    expect(formatDeaconName('Temesgen Abebe')).toBe('Dn. Temesgen Abebe');
  });

  it('prevents duplicate prefixes across English and Amharic title variations', () => {
    expect(formatDeaconName('Dn. Temesgen')).toBe('Dn. Temesgen');
    expect(formatDeaconName('Dn Temesgen')).toBe('Dn. Temesgen');
    expect(formatDeaconName('Deacon Temesgen')).toBe('Dn. Temesgen');
    expect(formatDeaconName('Dn. Dn. Temesgen')).toBe('Dn. Temesgen');
    expect(formatDeaconName('Deacon Dn. Temesgen Abebe')).toBe('Dn. Temesgen Abebe');
    expect(stripDeaconTitlePrefix('Daniel Bekele')).toBe('Daniel Bekele');
    expect(formatDeaconName('Daniel Bekele')).toBe('Dn. Daniel Bekele');
  });

  it('prepends ዲ/ን to Amharic names without duplication', () => {
    expect(formatDeaconName('ተመስገን')).toBe('ዲ/ን ተመስገን');
    expect(formatDeaconName('ተመስገን አበበ')).toBe('ዲ/ን ተመስገን አበበ');
    expect(formatDeaconName('ዲ/ን ተመስገን')).toBe('ዲ/ን ተመስገን');
    expect(formatDeaconName('ዲያቆን ተመስገን አበበ')).toBe('ዲ/ን ተመስገን አበበ');
    expect(formatDeaconName('Temesgen Abebe', 'ተመስገን አበበ', { lang: 'am' })).toBe(
      'ዲ/ን ተመስገን አበበ',
    );
    expect(formatDeaconName('Temesgen Abebe', 'ተመስገን አበበ', { lang: 'en' })).toBe(
      'Dn. Temesgen Abebe',
    );
  });

  it('supports clerical title overrides and preserves non-deacon ADMIN accounts', () => {
    expect(
      formatDeaconNameParts('Temesgen Abebe', 'ተመስገን አበበ', {
        title: 'ሊቀ ዲያቆናት',
      }),
    ).toEqual({
      english: 'Liqe Diakonat Temesgen Abebe',
      amharic: 'ሊቀ ዲያቆናት ተመስገን አበበ',
    });

    expect(
      formatDeaconName('Temesgen Abebe', 'ተመስገን አበበ', {
        title: 'መምህር',
        lang: 'am',
      }),
    ).toBe('መምህር ተመስገን አበበ');

    expect(
      formatDeaconName('Mahbere Administrator', 'የማኅበሩ አስተዳዳሪ', {
        role: 'ADMIN',
      }),
    ).toBe('Mahbere Administrator');

    expect(
      formatDeaconName('Mahbere Administrator', 'የማኅበሩ አስተዳዳሪ', {
        role: 'ADMIN',
        lang: 'am',
      }),
    ).toBe('የማኅበሩ አስተዳዳሪ');

    // Admin who is also a deacon keeps Dn. title
    expect(
      formatDeaconName('Temesgen Abebe', 'ተመስገን አበበ', {
        role: 'ADMIN',
        title: 'Dn.',
      }),
    ).toBe('Dn. Temesgen Abebe');
  });

  it('normalizes registration and profile payloads cleanly', () => {
    expect(
      normalizeDeaconProfileNames({
        fullName: 'Dn. Temesgen Abebe',
        fullNameAm: 'ዲያቆን ተመስገን አበበ',
        role: 'PENDING_DEACON',
      }),
    ).toEqual({
      fullName: 'Dn. Temesgen Abebe',
      fullNameAm: 'ዲ/ን ተመስገን አበበ',
      title: 'Dn.',
      titleAm: 'ዲ/ን',
    });

    // Changing clerical rank replaces old rank without duplication
    expect(
      normalizeDeaconProfileNames({
        fullName: 'Dn. Temesgen Abebe',
        fullNameAm: 'ዲ/ን ተመስገን አበበ',
        title: 'ሊቀ ዲያቆናት',
        role: 'DEACON',
        stripExtraTitles: ['Dn.', 'ዲ/ን'],
      }),
    ).toEqual({
      fullName: 'Liqe Diakonat Temesgen Abebe',
      fullNameAm: 'ሊቀ ዲያቆናት ተመስገን አበበ',
      title: 'Liqe Diakonat',
      titleAm: 'ሊቀ ዲያቆናት',
    });
  });
});

import { describe, it, expect } from 'vitest';
import { composeManualAddress, streetOfAddress, manualFieldsOf } from '../manualAddress';

// @covers FR-01.01
describe('composeManualAddress', () => {
  it('writes street, postcode and town as the one address line the invoice prints', () => {
    expect(composeManualAddress('Dorfstrasse 3', '6319', 'Allenwinden')).toBe('Dorfstrasse 3, 6319 Allenwinden');
  });

  it('leaves out a missing postcode or town without a dangling comma', () => {
    expect(composeManualAddress('Dorfstrasse 3', '', '')).toBe('Dorfstrasse 3');
    expect(composeManualAddress('Dorfstrasse 3', '6319', '')).toBe('Dorfstrasse 3, 6319');
    expect(composeManualAddress('Dorfstrasse 3', '', 'Baar')).toBe('Dorfstrasse 3, Baar');
  });

  it('is empty without a street, so the form still asks for the address', () => {
    expect(composeManualAddress('  ', '6319', 'Allenwinden')).toBe('');
  });

  it('trims the parts', () => {
    expect(composeManualAddress(' Dorfstrasse 3 ', ' 6319 ', ' Allenwinden ')).toBe('Dorfstrasse 3, 6319 Allenwinden');
  });
});

// @covers FR-01.01
describe('streetOfAddress', () => {
  it('takes the street out of a picked address line', () => {
    expect(streetOfAddress('Dorfstrasse 3, 6319 Allenwinden', '6319', 'Allenwinden')).toBe('Dorfstrasse 3');
  });

  it('keeps free text that carries no known postcode and town', () => {
    expect(streetOfAddress('Seestrasse 3', '', '')).toBe('Seestrasse 3');
  });

  it('keeps the whole line when it does not end in the postcode and town', () => {
    expect(streetOfAddress('Dorfstrasse 3, 6300 Zug', '6319', 'Allenwinden')).toBe('Dorfstrasse 3, 6300 Zug');
  });

  it('is empty for an empty address', () => {
    expect(streetOfAddress('', '', '')).toBe('');
  });
});

// @covers FR-01.01
describe('manualFieldsOf', () => {
  it('keeps the postcode and town of a picked address and takes its street', () => {
    expect(manualFieldsOf('Dorfstrasse 3, 6319 Allenwinden', '6319', 'Allenwinden'))
      .toEqual({ street: 'Dorfstrasse 3', plz: '6319', ort: 'Allenwinden' });
  });

  it('splits a full address typed into the search, so postcode and town are not repeated', () => {
    expect(manualFieldsOf('Dorfstrasse 3a, 6319 Allenwinden', '', ''))
      .toEqual({ street: 'Dorfstrasse 3a', plz: '6319', ort: 'Allenwinden' });
  });

  it('takes typed text without postcode as the street', () => {
    expect(manualFieldsOf('Bahnhofstr 1', '', '')).toEqual({ street: 'Bahnhofstr 1', plz: '', ort: '' });
  });

  it('starts empty without an address', () => {
    expect(manualFieldsOf('', '', '')).toEqual({ street: '', plz: '', ort: '' });
  });
});

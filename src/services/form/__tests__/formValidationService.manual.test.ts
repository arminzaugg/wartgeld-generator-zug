import { describe, it, expect } from 'vitest';
import { formValidationService } from '../formValidationService';
import { createFormValues } from '@/lib/__tests__/factories/formFactory';

const manual = (address: Partial<{ address: string; plz: string; ort: string; gemeindeBfs: string }>) =>
  formValidationService.validateForm(
    createFormValues({ address: 'Dorfstrasse 3, 6319 Allenwinden', plz: '6319', ort: 'Allenwinden', gemeindeBfs: '1701', ...address }),
    { manualAddress: true },
  );

// @covers FR-01.01
describe('formValidationService with a hand-typed address', () => {
  it('accepts a complete Zug address with a chosen municipality', () => {
    expect(manual({})).toEqual({});
  });

  it('reports every missing part at once, each under its own field', () => {
    expect(manual({ address: '', plz: '', ort: '', gemeindeBfs: '' })).toEqual({
      address: 'Adresse ist erforderlich',
      plz: 'PLZ ist erforderlich',
      ort: 'Ort ist erforderlich',
    });
  });

  it('asks for 4 digits when the postcode is malformed', () => {
    expect(manual({ plz: '631', gemeindeBfs: '' }).plz).toBe('Die PLZ hat 4 Ziffern');
    expect(manual({ plz: '63a9', gemeindeBfs: '' }).plz).toBe('Die PLZ hat 4 Ziffern');
  });

  it('refuses a postcode outside the Canton of Zug', () => {
    expect(manual({ plz: '8001', ort: 'Zürich', gemeindeBfs: '' })).toEqual({ plz: 'Diese PLZ liegt nicht im Kanton Zug' });
  });

  it('asks for the municipality once the postcode is in Zug', () => {
    expect(manual({ gemeindeBfs: '' })).toEqual({ gemeindeBfs: 'Bitte wählen Sie die zuständige Gemeinde' });
  });

  it('keeps the missing-street message when only the street is empty', () => {
    expect(manual({ address: '' })).toEqual({ address: 'Adresse ist erforderlich' });
  });
});

// @covers FR-01.01
describe('formValidationService with the address search', () => {
  it('points to manual entry when no suggestion was picked', () => {
    const errors = formValidationService.validateForm(createFormValues({ address: 'Seestrasse 3', plz: '', ort: '', gemeindeBfs: '' }));
    expect(errors).toEqual({ plz: 'Bitte wählen Sie die Adresse aus der Vorschlagsliste oder geben Sie sie manuell ein (PLZ fehlt)' });
  });

  it('reports only one address problem at a time, as before', () => {
    const errors = formValidationService.validateForm(createFormValues({ address: '', plz: '', ort: '', gemeindeBfs: '' }));
    expect(errors.address).toBe('Adresse ist erforderlich');
    expect(errors.plz).toBeUndefined();
    expect(errors.ort).toBeUndefined();
  });
});

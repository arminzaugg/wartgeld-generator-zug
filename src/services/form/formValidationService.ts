import { getMunicipality, proposeMunicipality } from '@/lib/municipality';
import type { FormValues } from '@/types/form';

const MUNICIPALITY_REQUIRED = 'Bitte wählen Sie die zuständige Gemeinde';
const ADDRESS_REQUIRED = 'Adresse ist erforderlich';
const OUTSIDE_ZUG = 'Diese PLZ liegt nicht im Kanton Zug';
/** Search mode: the postcode only arrives with a picked suggestion. */
const SEARCH_POSTCODE_MISSING = 'Bitte wählen Sie die Adresse aus der Vorschlagsliste oder geben Sie sie manuell ein (PLZ fehlt)';
/** Manual mode: one message per field. */
const MANUAL_POSTCODE_MISSING = 'PLZ ist erforderlich';
const MANUAL_POSTCODE_FORMAT = 'Die PLZ hat 4 Ziffern';
const MANUAL_TOWN_MISSING = 'Ort ist erforderlich';

const isKnownMunicipality = (value: string | boolean) =>
  typeof value === 'string' && /^\d+$/.test(value) && getMunicipality(Number(value)) !== undefined;

interface ValidationErrors {
  [key: string]: string;
}

export interface ValidationOptions {
  /** The address was typed by hand (street, postcode, town fields) instead of picked from the search. */
  manualAddress?: boolean;
}

/** The search fills postcode and town together, so one problem at a time is enough. */
const searchAddressErrors = (values: FormValues): ValidationErrors => {
  if (!values.address) return { address: ADDRESS_REQUIRED };
  if (!/^\d{4}$/.test(values.plz)) return { plz: SEARCH_POSTCODE_MISSING };
  if (!proposeMunicipality(values.plz, values.ort).known) return { plz: OUTSIDE_ZUG };
  if (!isKnownMunicipality(values.gemeindeBfs)) return { gemeindeBfs: MUNICIPALITY_REQUIRED };
  return {};
};

/** Hand-typed fields are checked one by one, so every field shows its own problem at once. */
const manualAddressErrors = (values: FormValues): ValidationErrors => {
  const errors: ValidationErrors = {};
  if (!values.address) errors.address = ADDRESS_REQUIRED;
  if (!values.ort.trim()) errors.ort = MANUAL_TOWN_MISSING;
  if (!values.plz) {
    errors.plz = MANUAL_POSTCODE_MISSING;
  } else if (!/^\d{4}$/.test(values.plz)) {
    errors.plz = MANUAL_POSTCODE_FORMAT;
  } else if (!proposeMunicipality(values.plz, values.ort).known) {
    errors.plz = OUTSIDE_ZUG;
  } else if (!isKnownMunicipality(values.gemeindeBfs)) {
    errors.gemeindeBfs = MUNICIPALITY_REQUIRED;
  }
  return errors;
};

export const formValidationService = {
  validateField(field: string, value: string | boolean): string {
    switch (field) {
      case 'vorname':
      case 'nachname':
        return typeof value === 'string' && value.length >= 2 ? '' : 'Mindestens 2 Zeichen erforderlich';
      case 'geburtsdatum':
        return value ? '' : 'Bitte geben Sie ein Datum ein';
      case 'gemeindeBfs':
        return isKnownMunicipality(value) ? '' : MUNICIPALITY_REQUIRED;
      default:
        return '';
    }
  },

  validateForm(values: FormValues, { manualAddress = false }: ValidationOptions = {}): ValidationErrors {
    const errors: ValidationErrors = manualAddress ? manualAddressErrors(values) : searchAddressErrors(values);

    if (!values.vorname || values.vorname.length < 2) {
      errors.vorname = 'Mindestens 2 Zeichen erforderlich';
    }
    if (!values.nachname || values.nachname.length < 2) {
      errors.nachname = 'Mindestens 2 Zeichen erforderlich';
    }
    if (!values.geburtsdatum) {
      errors.geburtsdatum = 'Datum ist erforderlich';
    }

    return errors;
  }
};
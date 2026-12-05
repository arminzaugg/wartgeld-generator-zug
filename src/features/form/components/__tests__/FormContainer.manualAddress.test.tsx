import { describe, it, expect, vi, afterEach } from 'vitest';
import { useState } from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { FormContainer } from '../FormContainer';
import { renderWithProviders } from '@/lib/__tests__/test-utils';
import { createFormValues } from '@/lib/__tests__/factories/formFactory';
import { applyAddressChange } from '@/features/form/addressChange';
import { emptyFormValues, type FormValues } from '@/types/form';

/** The form with real state, wired the way the invoice page wires it. */
const Page = ({ initial, onSubmit }: { initial: FormValues; onSubmit: () => void }) => {
  const [values, setValues] = useState(initial);
  return (
    <>
      <FormContainer
        values={values}
        onChange={(field, value) => setValues(prev => ({ ...prev, [field]: value }))}
        onAddressChange={(street, zipCode, city) => setValues(prev => applyAddressChange(prev, street, zipCode, city))}
        onClear={() => setValues(emptyFormValues)}
        onSubmit={onSubmit}
      />
      <output data-testid="state">{JSON.stringify(values)}</output>
    </>
  );
};

const renderPage = (initial: Partial<FormValues> = {}) => {
  const onSubmit = vi.fn();
  renderWithProviders(<Page initial={createFormValues(initial)} onSubmit={onSubmit} />);
  return onSubmit;
};
const state = (): FormValues => JSON.parse(screen.getByTestId('state').textContent ?? '{}');
const toManual = () => fireEvent.click(screen.getByRole('button', { name: 'Adresse manuell eingeben' }));
const toSearch = () => fireEvent.click(screen.getByRole('button', { name: 'Adresse suchen' }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Rechnung generieren' }));
const noAddress = { address: '', plz: '', ort: '', gemeindeBfs: '' };

afterEach(() => vi.restoreAllMocks());

// @covers FR-01.01
describe('FormContainer switching to a hand-typed address', () => {
  it('swaps the search for street, postcode and town fields without submitting, and focuses the street', () => {
    const onSubmit = renderPage(noAddress);

    toManual();

    expect(screen.queryByPlaceholderText('Strasse und Hausnummer')).toBeNull();
    expect(screen.getByLabelText('Strasse und Nr.')).toHaveFocus();
    expect(screen.getByLabelText('PLZ')).toBeInTheDocument();
    expect(screen.getByLabelText('Ort')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: /Bitte prüfen Sie/ }), 'no validation ran').toBeNull();
  });

  it('pre-fills the fields from a picked address and keeps its municipality', () => {
    renderPage({ address: 'Dorfstrasse 3, 6319 Allenwinden', plz: '6319', ort: 'Allenwinden', gemeindeBfs: '1701' });

    toManual();

    expect(screen.getByLabelText('Strasse und Nr.')).toHaveValue('Dorfstrasse 3');
    expect(screen.getByLabelText('PLZ')).toHaveValue('6319');
    expect(screen.getByLabelText('Ort')).toHaveValue('Allenwinden');
    expect(state()).toMatchObject({ address: 'Dorfstrasse 3, 6319 Allenwinden', gemeindeBfs: '1701' });
  });

  it('splits a full address typed into the failed search instead of repeating its postcode and town', () => {
    renderPage({ address: 'Dorfstrasse 3, 6319 Allenwinden', plz: '', ort: '', gemeindeBfs: '' });

    toManual();

    expect(screen.getByLabelText('Strasse und Nr.')).toHaveValue('Dorfstrasse 3');
    expect(screen.getByLabelText('PLZ')).toHaveValue('6319');
    expect(screen.getByLabelText('Ort')).toHaveValue('Allenwinden');
    expect(state()).toMatchObject({ address: 'Dorfstrasse 3, 6319 Allenwinden', plz: '6319', ort: 'Allenwinden', gemeindeBfs: '1701' });
  });

  it('writes the typed fields as one address line and proposes the municipality from postcode and town', () => {
    renderPage(noAddress);
    toManual();

    type('Strasse und Nr.', 'Dorfstrasse 3');
    type('PLZ', '6319');
    type('Ort', 'Allenwinden');

    expect(state()).toMatchObject({ address: 'Dorfstrasse 3, 6319 Allenwinden', plz: '6319', ort: 'Allenwinden', gemeindeBfs: '1701' });
    expect(screen.getByLabelText('Zuständige Gemeinde')).toBeEnabled();
  });

  it('keeps a hand-chosen municipality while only the street changes, and proposes again for a new postcode', () => {
    renderPage({ address: 'Hauptstrasse 1, 6314 Neuägeri', plz: '6314', ort: 'Neuägeri', gemeindeBfs: '' });
    toManual();
    fireEvent.change(screen.getByLabelText('Zuständige Gemeinde'), { target: { value: '1706' } });

    type('Strasse und Nr.', 'Hauptstrasse 9');
    expect(state().gemeindeBfs, 'street edit keeps the choice').toBe('1706');

    type('PLZ', '6319');
    type('Ort', 'Allenwinden');
    expect(state().gemeindeBfs, 'a new locality gets a new proposal').toBe('1701');
  });

  it('keeps postcode and town when only the street is cleared, and asks for the street on submit', async () => {
    const onSubmit = renderPage({ address: 'Dorfstrasse 3, 6319 Allenwinden', plz: '6319', ort: 'Allenwinden', gemeindeBfs: '1701' });
    toManual();

    type('Strasse und Nr.', '');
    submit();

    expect(screen.getByLabelText('PLZ')).toHaveValue('6319');
    expect(screen.getByLabelText('Ort')).toHaveValue('Allenwinden');
    expect(await screen.findByRole('button', { name: 'Strasse und Nr.: Adresse ist erforderlich' })).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows all missing parts at once and each summary entry focuses its field', async () => {
    renderPage(noAddress);
    toManual();

    submit();

    expect(await screen.findByRole('button', { name: 'PLZ: PLZ ist erforderlich' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ort: Ort ist erforderlich' }));
    expect(screen.getByLabelText('Ort')).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Strasse und Nr.: Adresse ist erforderlich' }));
    expect(screen.getByLabelText('Strasse und Nr.')).toHaveFocus();
  });

  it('drops problems found in search mode when switching, and checks again in manual terms', async () => {
    renderPage({ address: 'Seestrasse 3', plz: '', ort: '', gemeindeBfs: '' });
    submit();
    await screen.findByRole('button', { name: /aus der Vorschlagsliste/ });

    toManual();
    expect(screen.queryByText(/aus der Vorschlagsliste/), 'the search-mode problem is gone').toBeNull();

    submit();
    expect(await screen.findByRole('button', { name: 'PLZ: PLZ ist erforderlich' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ort: Ort ist erforderlich' })).toBeInTheDocument();
  });

  it('drops the town problem once a town is typed', async () => {
    renderPage(noAddress);
    toManual();
    submit();
    await screen.findByRole('button', { name: 'Ort: Ort ist erforderlich' });

    type('Ort', 'Allenwinden');

    expect(screen.queryByText('Ort ist erforderlich')).toBeNull();
  });

  it('submits a complete hand-typed Zug address', async () => {
    const onSubmit = renderPage(noAddress);
    toManual();
    type('Strasse und Nr.', 'Dorfstrasse 3');
    type('PLZ', '6319');
    type('Ort', 'Allenwinden');

    submit();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  it('refuses a postcode outside the Canton of Zug', async () => {
    const onSubmit = renderPage(noAddress);
    toManual();
    type('Strasse und Nr.', 'Bahnhofstrasse 1');
    type('PLZ', '8001');
    type('Ort', 'Zürich');

    submit();

    expect(await screen.findByRole('button', { name: 'PLZ: Diese PLZ liegt nicht im Kanton Zug' })).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

// @covers FR-01.01
describe('FormContainer switching back to the address search', () => {
  it('starts an empty search, clears the hand-typed address and focuses the search', () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    renderPage(noAddress);
    toManual();
    type('Strasse und Nr.', 'Dorfstrasse 3');
    type('PLZ', '6319');
    type('Ort', 'Allenwinden');

    toSearch();

    const search = screen.getByPlaceholderText('Strasse und Hausnummer');
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();
    expect(state()).toMatchObject(noAddress);
    expect(fetch, 'nothing typed by hand reaches the address search').not.toHaveBeenCalled();
  });

  it('starts manual entry afresh after a round trip', () => {
    renderPage(noAddress);
    toManual();
    type('Strasse und Nr.', 'Dorfstrasse 3');
    toSearch();

    toManual();

    expect(screen.getByLabelText('Strasse und Nr.')).toHaveValue('');
  });
});

// @covers FR-01.01
describe('FormContainer reset with a hand-typed address', () => {
  it('clears the three fields and stays in manual entry', () => {
    renderPage(noAddress);
    toManual();
    type('Strasse und Nr.', 'Dorfstrasse 3');
    type('PLZ', '6319');
    type('Ort', 'Allenwinden');

    fireEvent.click(screen.getByRole('button', { name: 'Zurücksetzen' }));

    expect(screen.getByLabelText('Strasse und Nr.')).toHaveValue('');
    expect(screen.getByLabelText('PLZ')).toHaveValue('');
    expect(screen.getByLabelText('Ort')).toHaveValue('');
  });
});

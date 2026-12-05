import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ManualAddressFields } from '../ManualAddressFields';

const renderFields = (props: Partial<Parameters<typeof ManualAddressFields>[0]> = {}) => {
  const onChange = vi.fn();
  render(<ManualAddressFields street="" plz="" ort="" onChange={onChange} {...props} />);
  return onChange;
};

// @covers FR-01.01
describe('ManualAddressFields', () => {
  it('groups street, postcode and town under the address legend', () => {
    renderFields();
    const group = screen.getByRole('group', { name: 'Adresse' });
    expect(group).toContainElement(screen.getByLabelText('Strasse und Nr.'));
    expect(group).toContainElement(screen.getByLabelText('PLZ'));
    expect(group).toContainElement(screen.getByLabelText('Ort'));
  });

  it('keeps the street field reachable under the address field id, so the label and summary links still work', () => {
    renderFields();
    expect(screen.getByLabelText('Strasse und Nr.')).toHaveAttribute('id', 'address-input');
  });

  it('reports each typed field', () => {
    const onChange = renderFields();
    fireEvent.change(screen.getByLabelText('Strasse und Nr.'), { target: { value: 'Dorfstrasse 3' } });
    fireEvent.change(screen.getByLabelText('PLZ'), { target: { value: '6319' } });
    fireEvent.change(screen.getByLabelText('Ort'), { target: { value: 'Allenwinden' } });
    expect(onChange.mock.calls).toEqual([['street', 'Dorfstrasse 3'], ['plz', '6319'], ['ort', 'Allenwinden']]);
  });

  it('limits the lengths so the invoice layout holds', () => {
    renderFields();
    expect(screen.getByLabelText('Strasse und Nr.')).toHaveAttribute('maxLength', '80');
    expect(screen.getByLabelText('PLZ')).toHaveAttribute('maxLength', '4');
    expect(screen.getByLabelText('PLZ')).toHaveAttribute('inputMode', 'numeric');
    expect(screen.getByLabelText('Ort')).toHaveAttribute('maxLength', '40');
  });

  it('shows each problem under its own field and links it for screen readers', () => {
    renderFields({ errors: { address: 'Adresse ist erforderlich', plz: 'Die PLZ hat 4 Ziffern', ort: 'Ort ist erforderlich' } });
    expect(screen.getByLabelText('Strasse und Nr.')).toHaveAccessibleDescription('Adresse ist erforderlich');
    expect(screen.getByLabelText('PLZ')).toHaveAccessibleDescription('Die PLZ hat 4 Ziffern');
    expect(screen.getByLabelText('Ort')).toHaveAccessibleDescription('Ort ist erforderlich');
    expect(screen.getByLabelText('PLZ')).toHaveAttribute('aria-invalid', 'true');
  });

  it('hints when the town is not a locality of the Zug postcode, without marking it as an error', () => {
    renderFields({ street: 'Dorfstrasse 3', plz: '6319', ort: 'Zug' });
    expect(screen.getByLabelText('Ort')).toHaveAccessibleDescription('Ort passt nicht zur PLZ – bitte prüfen');
    expect(screen.getByLabelText('Ort')).toHaveAttribute('aria-invalid', 'false');
  });

  it('gives no hint for a town that matches the postcode, whatever its case', () => {
    renderFields({ street: 'Dorfstrasse 3', plz: '6319', ort: 'allenwinden' });
    expect(screen.queryByText(/passt nicht zur PLZ/)).toBeNull();
  });

  it('gives no hint while the postcode is incomplete', () => {
    renderFields({ plz: '631', ort: 'Zug' });
    expect(screen.queryByText(/passt nicht zur PLZ/)).toBeNull();
  });

  it('leaves a postcode outside Zug to the form check instead of hinting', () => {
    renderFields({ plz: '8001', ort: 'Zürich' });
    expect(screen.queryByText(/passt nicht zur PLZ/)).toBeNull();
  });
});

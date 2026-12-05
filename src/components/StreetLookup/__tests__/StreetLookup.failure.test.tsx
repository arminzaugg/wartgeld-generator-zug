import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { onlineManager } from '@tanstack/react-query';
import { renderLookup } from './streetLookupTestUtils';

// @covers FR-01.02
describe('StreetLookup when the lookup service fails', () => {
  afterEach(() => vi.restoreAllMocks());

  it('tells the midwife the address search failed and shows no suggestion', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify({ error: 'Address lookup failed' }), { status: 502 }));
    renderLookup();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Bahnhofstr' } });

    expect(await screen.findByText('Fehler bei der Adresssuche')).toBeInTheDocument();
    expect(screen.queryByRole('option')).toBeNull();
  });

  it('marks the address field as invalid so its error styling also shows while focused', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify({ error: 'Address lookup failed' }), { status: 502 }));
    renderLookup();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Bahnhofstr' } });

    await waitFor(() => expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true'));
  });
});

// @covers FR-01.02
describe('StreetLookup offering manual entry', () => {
  afterEach(() => vi.restoreAllMocks());
  const failWith = (status: number) => vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    new Response(JSON.stringify({ error: 'Address lookup failed' }), { status }));

  it('offers manual entry when the search fails, and the click reaches it despite the list closing on outside clicks', async () => {
    failWith(500);
    const onManualEntry = vi.fn();
    renderLookup(onManualEntry);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Bahnhofstr' } });
    const offer = await screen.findByRole('button', { name: 'Adresse manuell eingeben' }, { timeout: 3000 });

    await userEvent.click(offer);

    expect(onManualEntry).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Adresssuche nicht erreichbar')).toBeInTheDocument();
  });

  it('keeps the offer out of the announced status message', async () => {
    failWith(500);
    renderLookup();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Bahnhofstr' } });
    const offer = await screen.findByRole('button', { name: 'Adresse manuell eingeben' }, { timeout: 3000 });

    const message = screen.getByText('Adresssuche nicht erreichbar').closest('[role="status"]');
    expect(message, 'the failure is announced').not.toBeNull();
    expect(message).not.toContainElement(offer);
  });

  it('retries an outage once, then tells her she can enter the address by hand', async () => {
    const fetch = failWith(502);
    renderLookup();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Bahnhofstr' } });

    await screen.findByText('Adresssuche nicht erreichbar', {}, { timeout: 3000 });
    expect(screen.getAllByText('Sie können die Adresse auch manuell eingeben.').length, 'the toast says so').toBeGreaterThan(0);
    expect(fetch, 'one attempt plus one retry').toHaveBeenCalledTimes(2);
  });

  it('does not retry a rate-limited search', async () => {
    const fetch = failWith(429);
    renderLookup();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Bahnhofstr' } });

    await screen.findByText('Adresssuche nicht erreichbar');
    await new Promise(resolve => setTimeout(resolve, 500)); // longer than the retry pause
    expect(fetch, 'a refused request is not repeated').toHaveBeenCalledTimes(1);
  });

  it('says the search is unreachable when the device is offline, instead of "nothing found"', async () => {
    // System boundary: the browser's network status as React Query sees it.
    onlineManager.setOnline(false);
    try {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
      renderLookup();
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Bahnhofstr' } });

      expect(await screen.findByText('Adresssuche nicht erreichbar', {}, { timeout: 3000 })).toBeInTheDocument();
      expect(screen.queryByText('Keine Adresse gefunden')).toBeNull();
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it('offers manual entry when the search finds nothing', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ results: [] })));
    const onManualEntry = vi.fn();
    renderLookup(onManualEntry);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Neubauweg 1' } });
    await screen.findByText('Keine Adresse gefunden');

    await userEvent.click(screen.getByRole('button', { name: 'Adresse manuell eingeben' }));

    expect(onManualEntry).toHaveBeenCalledTimes(1);
  });
});

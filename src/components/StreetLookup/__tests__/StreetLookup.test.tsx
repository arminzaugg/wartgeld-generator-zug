import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { StreetLookup } from '../../StreetLookup';
import { Toaster } from '@/components/ui/toaster';

const allenwinden = {
  street: 'Allenwindenstrasse', houseNumber: '4', houseNumberAddition: '', postcode: '6319', town: 'Allenwinden',
};

const renderLookup = (onManualEntry = vi.fn()) => {
  const onChange = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <StreetLookup value="x" onChange={onChange} onManualEntry={onManualEntry} />
      <Toaster />
    </QueryClientProvider>,
  );
  return onChange;
};

const pickAllenwinden = async (onChange: ReturnType<typeof vi.fn>) => {
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwinden' } });
  fireEvent.mouseDown(await screen.findByRole('option'));
  expect(onChange).toHaveBeenLastCalledWith('Allenwindenstrasse 4, 6319 Allenwinden', '6319', 'Allenwinden');
};

// @covers FR-01.01
describe('StreetLookup typed over a picked address', () => {
  beforeEach(() => {
    // System boundary: the same-origin lookup service.
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ results: [allenwinden] })));
  });
  afterEach(() => vi.restoreAllMocks());

  it('clears postcode and town when a different address is typed over the pick', async () => {
    const onChange = renderLookup();
    await pickAllenwinden(onChange);

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Seestrasse 3, 6300 Zug' } });

    expect(onChange).toHaveBeenLastCalledWith('Seestrasse 3, 6300 Zug', undefined, undefined);
  });

  it('keeps postcode and town when the picked street is typed with a house number', async () => {
    const onChange = renderLookup();
    await pickAllenwinden(onChange);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwindenstrasse , 6319 Allenwinden' } });
    onChange.mockClear();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwindenstrasse 4, 6319 Allenwinden' } });

    expect(onChange).toHaveBeenLastCalledWith('Allenwindenstrasse 4, 6319 Allenwinden', '6319', 'Allenwinden');
  });

  it('passes a changed house number on to the form', async () => {
    const onChange = renderLookup();
    await pickAllenwinden(onChange);

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwindenstrasse 6, 6319 Allenwinden' } });

    expect(onChange).toHaveBeenLastCalledWith('Allenwindenstrasse 6, 6319 Allenwinden', '6319', 'Allenwinden');
  });

  it('uses the house number of the clicked suggestion over a different typed one', async () => {
    const onChange = renderLookup();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwindenstrasse 1, 6319 Allenwinden' } });
    fireEvent.mouseDown(await screen.findByRole('option'));

    expect(onChange).toHaveBeenLastCalledWith('Allenwindenstrasse 4, 6319 Allenwinden', '6319', 'Allenwinden');
  });

  it('clears postcode and town when a longer street name is typed over the pick', async () => {
    const onChange = renderLookup();
    await pickAllenwinden(onChange);

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwindenstrassenweg 4, 6319 Allenwinden' } });

    expect(onChange).toHaveBeenLastCalledWith('Allenwindenstrassenweg 4, 6319 Allenwinden', undefined, undefined);
  });
});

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

// @covers FR-01.02
describe('StreetLookup while typing', () => {
  let fetchSpy: MockInstance<typeof fetch>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ results: [allenwinden] })));
  });
  afterEach(() => vi.restoreAllMocks());

  it('looks up once after a pause instead of once per keystroke', async () => {
    renderLookup();
    for (const value of ['Al', 'All', 'Alle', 'Allen', 'Allenw']) {
      fireEvent.change(screen.getByRole('combobox'), { target: { value } });
    }

    await screen.findByRole('option');

    expect(fetchSpy, 'one request for the final text').toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchSpy.mock.calls[0][1]?.body)).searchTerm).toBe('Allenw');
  });

  it('hides suggestions for the previous text until the new lookup is due', async () => {
    renderLookup();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwinden' } });
    await screen.findByRole('option');

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Seestrasse' } });

    expect(screen.queryByRole('option'), 'stale suggestions are not offered').not.toBeInTheDocument();
  });

  it('does not keep a highlighted row when a new list arrives', async () => {
    const onChange = renderLookup();
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'Allenwinden' } });
    await screen.findByRole('option');
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    fireEvent.change(input, { target: { value: 'Allenwinden 1' } });
    await screen.findByRole('option');
    fireEvent.keyDown(input, { key: 'Enter' });

    const picked = onChange.mock.calls.filter(([, zipCode]) => zipCode !== undefined);
    expect(picked, 'Enter picks nothing until a row of the new list is highlighted').toEqual([]);
  });

  it('hides the error of the previous text once the user types again', async () => {
    // An outage is retried once, so both attempts for the first text fail.
    fetchSpy
      .mockImplementationOnce(async () => new Response('{}', { status: 500 }))
      .mockImplementationOnce(async () => new Response('{}', { status: 500 }));
    renderLookup();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwinden' } });
    await screen.findByText('Adresssuche nicht erreichbar');

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Seestrasse' } });

    expect(screen.queryByText('Adresssuche nicht erreichbar'), 'the old error is not shown for the new text').not.toBeInTheDocument();
  });
});

// @covers FR-01.02
describe('StreetLookup closing the list with Escape', () => {
  afterEach(() => vi.restoreAllMocks());
  const respondWith = (results: unknown[]) =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ results })));

  it('closes the suggestions', async () => {
    respondWith([allenwinden]);
    renderLookup();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwinden' } });
    await screen.findByRole('option');

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });

    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('closes the "no address found" message', async () => {
    respondWith([]);
    renderLookup();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Xyzstrasse' } });
    await screen.findByText('Keine Adresse gefunden');

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });

    expect(screen.queryByText('Keine Adresse gefunden')).toBeNull();
  });

  it('closes the list when the typed text is cleared', async () => {
    respondWith([allenwinden]);
    renderLookup();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwinden' } });
    await screen.findByRole('option');

    await userEvent.click(screen.getByRole('button', { name: 'Eingabe löschen' }));

    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.queryByText('Geben Sie eine Adresse ein')).toBeNull();
  });

  it('leaves Escape alone when no list is open', () => {
    respondWith([]);
    renderLookup();

    const notPrevented = fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });

    expect(notPrevented).toBe(true);
  });

  it('credits the Swiss Post below the suggestions, outside the list itself', async () => {
    respondWith([allenwinden]);
    renderLookup();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwinden' } });
    await screen.findByRole('option');

    const credit = screen.getByText('Adressdaten: Schweizerische Post');
    expect(screen.getByRole('listbox')).not.toContainElement(credit);
  });
});

import { describe, it, expect, vi, afterEach } from 'vitest';
import { addressService, AddressLookupError, LOOKUP_TIMEOUT_MS } from '../addressService';

const respond = (body: unknown, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.restoreAllMocks());

// @covers FR-01.02
describe('addressService.lookupStreet', () => {
  it('asks the own-origin lookup service and maps its suggestions', async () => {
    const fetch = respond({ results: [
      { street: 'Bahnhofstrasse', houseNumber: '1', houseNumberAddition: 'a', postcode: '6300', town: 'Zug' },
      { street: 'Dorfstrasse', houseNumber: '', houseNumberAddition: '', postcode: '6313', town: 'Menzingen' },
    ] });

    await expect(addressService.lookupStreet('Bahnhofstr 1a', '6300')).resolves.toEqual([
      { streetName: 'Bahnhofstrasse', zipCode: '6300', city: 'Zug', houseNumbers: [{ number: '1', addition: 'a' }] },
      { streetName: 'Dorfstrasse', zipCode: '6313', city: 'Menzingen', houseNumbers: undefined },
    ]);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/address');
    expect(init).toMatchObject({ method: 'POST', headers: { 'Content-Type': 'application/json' } });
    expect(JSON.parse(String(init?.body))).toEqual({ searchTerm: 'Bahnhofstr 1a', zipCode: '6300' });
  });

  it('fails when the lookup service answers with an error', async () => {
    respond({ error: 'Address lookup failed' }, 502);
    await expect(addressService.lookupStreet('Bahnhofstr')).rejects.toThrow('Address lookup failed (502)');
  });

  it('reports how long a failed lookup took, so a slow failure is not repeated', async () => {
    respond({ error: 'Address lookup failed' }, 502);
    const error = await addressService.lookupStreet('Bahnhofstr').catch(e => e);
    expect(error.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(error.elapsedMs).toBeLessThan(1000);
  });

  it('reports the HTTP status of a failed lookup so a rate limit can be told from an outage', async () => {
    respond({ error: 'Too many requests' }, 429);
    await expect(addressService.lookupStreet('Bahnhofstr')).rejects.toMatchObject({ name: 'AddressLookupError', status: 429 });
  });

  it('gives up on a lookup that does not answer in time', async () => {
    vi.useFakeTimers();
    try {
      // A lookup that hangs until its request is cancelled.
      vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      }));
      let settled = false;
      const failure = addressService.lookupStreet('Bahnhofstr').finally(() => { settled = true; });
      const outcome = expect(failure).rejects.toMatchObject({ name: 'AddressLookupError', status: undefined, timedOut: true });

      await vi.advanceTimersByTimeAsync(LOOKUP_TIMEOUT_MS - 1);
      expect(settled, 'still waiting just before the deadline').toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await outcome;
      expect(LOOKUP_TIMEOUT_MS, 'longer than the lookup service waits for Swiss Post (8 s), so its own answer arrives first').toBe(9000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('counts an answer that stops arriving as a time-out', async () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
        const body = new ReadableStream({
          start(stream) { init?.signal?.addEventListener('abort', () => stream.error(new DOMException('aborted', 'AbortError'))); },
        });
        return new Response(body, { status: 200 });
      });
      const failure = addressService.lookupStreet('Bahnhofstr');
      const outcome = expect(failure).rejects.toMatchObject({ name: 'AddressLookupError', timedOut: true });

      await vi.advanceTimersByTimeAsync(LOOKUP_TIMEOUT_MS);
      await outcome;
    } finally {
      vi.useRealTimers();
    }
  });

  it('reports an unreadable answer with its status, so it is not retried', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html>', { status: 200 }));
    await expect(addressService.lookupStreet('Bahnhofstr')).rejects.toMatchObject({ name: 'AddressLookupError', status: 200, timedOut: false });
  });

  it('tells a lost connection apart from a time-out', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(addressService.lookupStreet('Bahnhofstr')).rejects.toMatchObject({ status: undefined, timedOut: false });
  });

  it('does not ask for fewer than two characters', async () => {
    const fetch = respond({ results: [] });
    await expect(addressService.lookupStreet(' B ')).resolves.toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
});

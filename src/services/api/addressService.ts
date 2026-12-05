import type { AddressLookupResponse, StreetSummary } from "@/types/address";

/** Same-origin lookup service (Bunny edge script; Vite dev middleware locally). */
const LOOKUP_URL = '/api/address';
/**
 * A lookup that has not answered by then counts as failed, so the midwife is told and can type the
 * address by hand. Longer than the lookup service waits for Swiss Post (8 s), so its answer comes first.
 */
export const LOOKUP_TIMEOUT_MS = 9000;

/**
 * A failed lookup. `status` is the HTTP status, or undefined when no answer arrived;
 * `timedOut` marks a lookup that hit the deadline; `elapsedMs` is how long the attempt took
 * (a slow failure is not worth repeating: it would double the wait).
 */
export class AddressLookupError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly timedOut = false,
    public readonly elapsedMs = 0,
  ) {
    super(message);
    this.name = 'AddressLookupError';
  }
}

export const addressService = {
  async lookupStreet(searchTerm: string, zipCode?: string): Promise<StreetSummary[]> {
    if (searchTerm.trim().length < 2) return [];

    // A plain controller and timer (not AbortSignal.timeout, which older Safari lacks); the
    // deadline also covers reading the answer.
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);
    const started = Date.now();
    const failure = (message: string, status?: number) =>
      new AddressLookupError(message, status, controller.signal.aborted, Date.now() - started);
    try {
      let response: Response;
      try {
        response = await fetch(LOOKUP_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ searchTerm, zipCode }),
          signal: controller.signal,
        });
      } catch {
        throw failure(controller.signal.aborted ? 'Address lookup timed out' : 'Address lookup did not answer');
      }
      if (!response.ok) throw failure(`Address lookup failed (${response.status})`, response.status);

      // Results arrive filtered and ranked (see edge/address-lookup/handler.ts).
      let body: AddressLookupResponse;
      try {
        body = await response.json() as AddressLookupResponse;
      } catch {
        // A body cut off by the deadline is a time-out; an unreadable answer would not improve on a retry.
        throw controller.signal.aborted
          ? failure('Address lookup timed out')
          : failure('Address lookup returned an unreadable answer', response.status);
      }
      const { results = [] } = body;
      return results.map(item => ({
        streetName: item.street,
        zipCode: item.postcode,
        city: item.town,
        houseNumbers: item.houseNumber
          ? [{ number: item.houseNumber, addition: item.houseNumberAddition }]
          : undefined,
      }));
    } finally {
      clearTimeout(deadline);
    }
  }
};

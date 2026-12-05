import { describe, it, expect } from 'vitest';
import { shouldRetryLookup } from '../useStreetAutocomplete';
import { AddressLookupError } from '@/services/api/addressService';

// @covers FR-01.02
describe('shouldRetryLookup', () => {
  it('retries a quick outage (server error) once', () => {
    const outage = new AddressLookupError('Address lookup failed (502)', 502, false, 300);
    expect(shouldRetryLookup(0, outage)).toBe(true);
    expect(shouldRetryLookup(1, outage), 'no second retry').toBe(false);
  });

  it('retries a lost connection once', () => {
    expect(shouldRetryLookup(0, new AddressLookupError('Address lookup did not answer'))).toBe(true);
    expect(shouldRetryLookup(0, new TypeError('Failed to fetch'))).toBe(true);
    expect(shouldRetryLookup(1, new TypeError('Failed to fetch'))).toBe(false);
  });

  it('does not repeat a slow failure, so the error shows after one wait', () => {
    expect(shouldRetryLookup(0, new AddressLookupError('Address lookup failed (502)', 502, false, 8000))).toBe(false);
  });

  it('does not repeat a lookup that ran into the deadline, so the error shows after one wait', () => {
    expect(shouldRetryLookup(0, new AddressLookupError('Address lookup timed out', undefined, true))).toBe(false);
  });

  it('does not retry an unreadable answer', () => {
    expect(shouldRetryLookup(0, new AddressLookupError('Address lookup returned an unreadable answer', 200))).toBe(false);
  });

  it('never retries a refused request such as a rate limit', () => {
    expect(shouldRetryLookup(0, new AddressLookupError('Address lookup failed (429)', 429))).toBe(false);
    expect(shouldRetryLookup(0, new AddressLookupError('Address lookup failed (400)', 400))).toBe(false);
  });
});

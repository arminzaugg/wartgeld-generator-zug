import { useQuery } from "@tanstack/react-query";
import { addressService, AddressLookupError } from "@/services/api/addressService";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { StreetSummary } from "@/types/address";

/** Waiting time after the last keystroke, so fast typing sends one lookup instead of one per letter. */
export const TYPING_PAUSE_MS = 250;

/** Pause before the one retry of a failed lookup. */
export const RETRY_DELAY_MS = 300;
/** Only a failure this quick is repeated, so a failing search always answers within one deadline. */
export const QUICK_FAILURE_MS = 2000;

/**
 * A quick lost connection or server error is retried once, so the midwife learns within seconds that
 * she can type the address by hand. Not retried: a time-out or other slow failure (it would double the
 * wait) and a refused request (4xx, e.g. the rate limit).
 */
export const shouldRetryLookup = (failureCount: number, error: unknown): boolean => {
  if (failureCount >= 1) return false;
  if (!(error instanceof AddressLookupError)) return true;
  if (error.timedOut || error.elapsedMs >= QUICK_FAILURE_MS) return false;
  return error.status === undefined || error.status >= 500;
};

export const useStreetAutocomplete = (searchTerm: string, zipCode?: string) => {
  const debouncedTerm = useDebouncedValue(searchTerm, TYPING_PAUSE_MS);
  const settled = debouncedTerm === searchTerm;

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['streetSearch', debouncedTerm, zipCode],
    queryFn: () => addressService.lookupStreet(debouncedTerm, zipCode),
    enabled: debouncedTerm.length > 0,
    retry: shouldRetryLookup,
    // Offline the lookup must fail (and offer manual entry) instead of pausing as "nothing found".
    networkMode: 'always',
    retryDelay: RETRY_DELAY_MS,
  });

  // Results and errors for an earlier text are never shown while a newer lookup is pending.
  const suggestions: StreetSummary[] = settled ? data : [];
  return {
    suggestions,
    isLoading: searchTerm.length > 0 && (!settled || isLoading),
    error: settled ? error : null,
  };
};

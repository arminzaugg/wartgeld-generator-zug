import { vi, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StreetLookup } from '../../StreetLookup';
import { Toaster } from '@/components/ui/toaster';

/**
 * Shared setup for the StreetLookup test files: one rendered lookup with a toaster. Client-level retries are off;
 * the lookup hook's own retry policy (one retry on an outage, none on 429) still applies.
 */
export const allenwinden = {
  street: 'Allenwindenstrasse', houseNumber: '4', houseNumberAddition: '', postcode: '6319', town: 'Allenwinden',
};

export const renderLookup = (onManualEntry = vi.fn()) => {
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

export const pickAllenwinden = async (onChange: ReturnType<typeof vi.fn>) => {
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Allenwinden' } });
  fireEvent.mouseDown(await screen.findByRole('option'));
  expect(onChange).toHaveBeenLastCalledWith('Allenwindenstrasse 4, 6319 Allenwinden', '6319', 'Allenwinden');
};

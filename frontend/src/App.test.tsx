import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import { authApi } from './services/authApi';

describe('App foundation', () => {
  it('renders ApnaBooking header, category explorer, and landing heading', async () => {
    vi.spyOn(authApi, 'bootstrapSession').mockResolvedValue(null);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('ApnaBooking')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /explore by category/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /why apnabooking/i })).toBeInTheDocument();
  });
});

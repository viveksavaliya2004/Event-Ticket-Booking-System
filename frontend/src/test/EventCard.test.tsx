import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { EventCard } from '../features/events/EventCard';
import type { EventItem } from '../types/api';

const baseEvent: EventItem = {
  id: '11111111-1111-4111-8111-111111111111',
  eventCode: 'CON-101',
  name: 'Indie Concert Night',
  description: 'Live music',
  venue: 'Mumbai Arena',
  category: 'CONCERT',
  startsAt: new Date(Date.now() + 86_400_000).toISOString(),
  ticketPrice: '1499.00',
  totalSeats: 100,
  availableSeats: 5,
  imageUrl: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  hasStarted: false,
  isSoldOut: false,
};

describe('EventCard', () => {
  it('displays event details and low-seat warning when <= 10 seats remain', () => {
    render(
      <MemoryRouter>
        <EventCard event={baseEvent} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Indie Concert Night')).toBeInTheDocument();
    expect(screen.getByText('Only 5 left')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '5');
    expect(screen.getByRole('link', { name: 'Book Tickets' })).toBeInTheDocument();
  });

  it('disables Book Tickets button when sold out', () => {
    render(
      <MemoryRouter>
        <EventCard event={{ ...baseEvent, availableSeats: 0, isSoldOut: true }} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Sold out')).toBeInTheDocument();
    const bookBtn = screen.getByRole('button', { name: /book tickets/i });
    expect(bookBtn).toBeDisabled();
  });

  it('disables Book Tickets button when event has already started', () => {
    render(
      <MemoryRouter>
        <EventCard event={{ ...baseEvent, hasStarted: true }} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Started')).toBeInTheDocument();
    const bookBtn = screen.getByRole('button', { name: /book tickets/i });
    expect(bookBtn).toBeDisabled();
  });
});

import { useQuery } from '@tanstack/react-query';
import { CalendarX2 } from 'lucide-react';
import { useMemo, type JSX } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Pagination } from '../components/Pagination';
import { CardSkeleton } from '../components/Skeleton';
import { EventCard } from '../features/events/EventCard';
import { EventFilterBar } from '../features/events/EventFilterBar';
import { eventsApi, type EventSearchFilters } from '../services/eventsApi';
import type { EventCategory } from '../types/api';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

const QUICK_CATEGORIES: Array<{ value: '' | EventCategory; label: string }> = [
  { value: '', label: 'All' },
  { value: 'CONCERT', label: 'Concerts' },
  { value: 'CONFERENCE', label: 'Conferences' },
  { value: 'SPORTS', label: 'Sports' },
  { value: 'THEATRE', label: 'Theatre' },
  { value: 'OTHER', label: 'Other' },
];

export function EventsPage(): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters: EventSearchFilters = useMemo(() => {
    const pageRaw = Number.parseInt(searchParams.get('page') ?? '1', 10);
    return {
      name: searchParams.get('name') ?? '',
      venue: searchParams.get('venue') ?? '',
      category: (searchParams.get('category') as EventCategory | null) ?? '',
      dateFrom: searchParams.get('dateFrom') ?? '',
      dateTo: searchParams.get('dateTo') ?? '',
      minPrice: searchParams.get('minPrice') ?? '',
      maxPrice: searchParams.get('maxPrice') ?? '',
      sort: (searchParams.get('sort') as EventSearchFilters['sort'] | null) ?? 'startsAt',
      order: (searchParams.get('order') as EventSearchFilters['order'] | null) ?? 'asc',
      page: Number.isFinite(pageRaw) && pageRaw >= 1 ? pageRaw : 1,
      limit: 12,
    };
  }, [searchParams]);

  const updateFilters = (next: EventSearchFilters): void => {
    const params = new URLSearchParams();
    if (next.name?.trim()) params.set('name', next.name.trim());
    if (next.venue?.trim()) params.set('venue', next.venue.trim());
    if (next.category) params.set('category', next.category);
    if (next.dateFrom) params.set('dateFrom', next.dateFrom);
    if (next.dateTo) params.set('dateTo', next.dateTo);
    if (next.minPrice) params.set('minPrice', next.minPrice);
    if (next.maxPrice) params.set('maxPrice', next.maxPrice);
    if (next.sort && next.sort !== 'startsAt') params.set('sort', next.sort);
    if (next.order && next.order !== 'asc') params.set('order', next.order);
    if (next.page && next.page > 1) params.set('page', String(next.page));
    setSearchParams(params, { replace: true });
  };

  const clearFilters = (): void => {
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const hasFilterQuery = Boolean(
    filters.name ||
    filters.venue ||
    filters.category ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.minPrice ||
    filters.maxPrice ||
    (filters.sort && filters.sort !== 'startsAt') ||
    (filters.order && filters.order !== 'asc'),
  );

  const eventsQuery = useQuery({
    queryKey: ['events', filters],
    queryFn: () =>
      hasFilterQuery ? eventsApi.search(filters) : eventsApi.list(filters.page ?? 1, 12),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover concerts, conferences, sports matches, and theatre shows on ApnaBooking.
          </p>
        </div>
        {eventsQuery.data && (
          <p className="text-sm font-medium text-slate-600">
            {eventsQuery.data.meta.total} event{eventsQuery.data.meta.total === 1 ? '' : 's'} found
          </p>
        )}
      </div>

      {/* Quick category chips */}
      <div
        role="group"
        aria-label="Quick category filter"
        className="flex flex-wrap items-center gap-2"
      >
        {QUICK_CATEGORIES.map((cat) => {
          const isActive = (filters.category ?? '') === cat.value;
          return (
            <button
              key={cat.label}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                updateFilters({ ...filters, category: cat.value, page: 1 });
              }}
              className={`min-h-[44px] rounded-full border px-3.5 py-1 text-sm font-medium transition sm:min-h-[36px] ${
                isActive
                  ? 'border-brand-600 bg-brand-600 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      <EventFilterBar filters={filters} onChange={updateFilters} onClear={clearFilters} />

      {eventsQuery.isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : eventsQuery.isError ? (
        <ErrorState
          message={getFriendlyErrorMessage(eventsQuery.error)}
          onRetry={() => {
            void eventsQuery.refetch();
          }}
        />
      ) : !eventsQuery.data || eventsQuery.data.items.length === 0 ? (
        <EmptyState
          icon={<CalendarX2 className="h-6 w-6" aria-hidden="true" />}
          title="No events match your filters"
          description="Try adjusting your search criteria or clearing active filters to see upcoming events."
          action={
            hasFilterQuery ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {eventsQuery.data.items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
          <Pagination
            meta={eventsQuery.data.meta}
            onPageChange={(nextPage) => {
              updateFilters({ ...filters, page: nextPage });
            }}
          />
        </>
      )}
    </div>
  );
}

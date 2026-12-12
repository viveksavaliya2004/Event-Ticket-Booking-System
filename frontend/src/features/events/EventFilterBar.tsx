import { Calendar, IndianRupee, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { useState, type JSX } from 'react';
import { Button } from '../../components/Button';
import type { EventSearchFilters } from '../../services/eventsApi';

interface EventFilterBarProps {
  filters: EventSearchFilters;
  onChange: (next: EventSearchFilters) => void;
  onClear: () => void;
}

const SORT_OPTIONS = [
  { value: 'startsAt:asc', label: 'Soonest first' },
  { value: 'startsAt:desc', label: 'Latest first' },
  { value: 'price:asc', label: 'Price: Low to High' },
  { value: 'price:desc', label: 'Price: High to Low' },
  { value: 'name:asc', label: 'Name: A to Z' },
];

export function EventFilterBar({ filters, onChange, onClear }: EventFilterBarProps): JSX.Element {
  const advancedFilterCount = [
    filters.venue,
    filters.dateFrom,
    filters.dateTo,
    filters.minPrice,
    filters.maxPrice,
  ].filter(Boolean).length;

  const [showAdvanced, setShowAdvanced] = useState(advancedFilterCount > 0);

  const hasAnyFilter = Boolean(filters.name || filters.category || advancedFilterCount > 0);
  const currentSortValue = `${filters.sort ?? 'startsAt'}:${filters.order ?? 'asc'}`;

  return (
    <section
      aria-label="Search and filter events"
      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
    >
      {/* Primary compact bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="event-search-name" className="sr-only">
            Search by event name
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="event-search-name"
            type="search"
            placeholder="Search events by name (e.g. Arijit, Summit, Marathon)..."
            value={filters.name ?? ''}
            onChange={(e) => {
              onChange({ ...filters, name: e.target.value, page: 1 });
            }}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-[165px] flex-1 sm:flex-initial">
            <label htmlFor="event-sort-select" className="sr-only">
              Sort by
            </label>
            <select
              id="event-sort-select"
              value={currentSortValue}
              onChange={(e) => {
                const [sort, order] = e.target.value.split(':') as [
                  'startsAt' | 'price' | 'name',
                  'asc' | 'desc',
                ];
                onChange({ ...filters, sort, order, page: 1 });
              }}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant={showAdvanced || advancedFilterCount > 0 ? 'primary' : 'secondary'}
            onClick={() => {
              setShowAdvanced((prev) => !prev);
            }}
            aria-expanded={showAdvanced}
            className="rounded-xl"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Filters</span>
            {advancedFilterCount > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/20 px-1.5 text-xs font-semibold">
                {advancedFilterCount}
              </span>
            )}
          </Button>

          {hasAnyFilter && (
            <Button variant="ghost" onClick={onClear} className="rounded-xl text-slate-600">
              <X className="h-4 w-4" aria-hidden="true" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Collapsible advanced filter drawer */}
      {showAdvanced && (
        <div className="mt-3 grid gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="filter-venue"
              className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Venue or city
            </label>
            <input
              id="filter-venue"
              type="text"
              placeholder="e.g. Mumbai"
              value={filters.venue ?? ''}
              onChange={(e) => {
                onChange({ ...filters, venue: e.target.value, page: 1 });
              }}
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="filter-date-from"
              className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              From date
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={filters.dateFrom ?? ''}
              onChange={(e) => {
                onChange({ ...filters, dateFrom: e.target.value, page: 1 });
              }}
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="filter-date-to"
              className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              To date
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={filters.dateTo ?? ''}
              onChange={(e) => {
                onChange({ ...filters, dateTo: e.target.value, page: 1 });
              }}
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="filter-min-price"
              className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <IndianRupee className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Min price
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              placeholder="0"
              value={filters.minPrice ?? ''}
              onChange={(e) => {
                onChange({ ...filters, minPrice: e.target.value, page: 1 });
              }}
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="filter-max-price"
              className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <IndianRupee className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Max price
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              placeholder="5000"
              value={filters.maxPrice ?? ''}
              onChange={(e) => {
                onChange({ ...filters, maxPrice: e.target.value, page: 1 });
              }}
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>
        </div>
      )}
    </section>
  );
}

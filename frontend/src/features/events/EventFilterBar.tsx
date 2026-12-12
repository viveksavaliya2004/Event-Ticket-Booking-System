import { Filter, Search, X } from 'lucide-react';
import { useState, type JSX } from 'react';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import type { EventSearchFilters } from '../../services/eventsApi';

interface EventFilterBarProps {
  filters: EventSearchFilters;
  onChange: (next: EventSearchFilters) => void;
  onClear: () => void;
}

const CATEGORY_OPTIONS = [
  { value: '', label: 'All categories' },
  { value: 'CONCERT', label: 'Concert' },
  { value: 'CONFERENCE', label: 'Conference' },
  { value: 'SPORTS', label: 'Sports' },
  { value: 'THEATRE', label: 'Theatre' },
  { value: 'OTHER', label: 'Other' },
];

const SORT_OPTIONS = [
  { value: 'startsAt:asc', label: 'Soonest first' },
  { value: 'startsAt:desc', label: 'Latest first' },
  { value: 'price:asc', label: 'Price: Low to High' },
  { value: 'price:desc', label: 'Price: High to Low' },
  { value: 'name:asc', label: 'Name: A to Z' },
];

export function EventFilterBar({ filters, onChange, onClear }: EventFilterBarProps): JSX.Element {
  const [mobileOpen, setMobileOpen] = useState(false);

  const hasActiveFilters = Boolean(
    filters.name ||
    filters.venue ||
    filters.category ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.minPrice ||
    filters.maxPrice,
  );

  const currentSortValue = `${filters.sort ?? 'startsAt'}:${filters.order ?? 'asc'}`;

  return (
    <section
      aria-label="Search and filter events"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input
            label="Search by event name"
            type="search"
            placeholder="e.g. Arijit, Summit, Marathon..."
            value={filters.name ?? ''}
            onChange={(e) => {
              onChange({ ...filters, name: e.target.value, page: 1 });
            }}
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            className="sm:hidden"
            onClick={() => {
              setMobileOpen((prev) => !prev);
            }}
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            Filters
          </Button>
          {hasActiveFilters && (
            <Button variant="ghost" onClick={onClear}>
              <X className="h-4 w-4" aria-hidden="true" />
              Clear
            </Button>
          )}
        </div>
      </div>

      <div
        className={`mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 ${
          mobileOpen ? 'grid' : 'hidden sm:grid'
        }`}
      >
        <Input
          label="Venue"
          placeholder="City or venue"
          value={filters.venue ?? ''}
          onChange={(e) => {
            onChange({ ...filters, venue: e.target.value, page: 1 });
          }}
        />
        <Select
          label="Category"
          options={CATEGORY_OPTIONS}
          value={filters.category ?? ''}
          onChange={(e) => {
            onChange({
              ...filters,
              category: e.target.value as EventSearchFilters['category'],
              page: 1,
            });
          }}
        />
        <Input
          label="From date"
          type="date"
          value={filters.dateFrom ?? ''}
          onChange={(e) => {
            onChange({ ...filters, dateFrom: e.target.value, page: 1 });
          }}
        />
        <Input
          label="To date"
          type="date"
          value={filters.dateTo ?? ''}
          onChange={(e) => {
            onChange({ ...filters, dateTo: e.target.value, page: 1 });
          }}
        />
        <Input
          label="Min price (₹)"
          type="number"
          min="0"
          placeholder="0"
          value={filters.minPrice ?? ''}
          onChange={(e) => {
            onChange({ ...filters, minPrice: e.target.value, page: 1 });
          }}
        />
        <Input
          label="Max price (₹)"
          type="number"
          min="0"
          placeholder="5000"
          value={filters.maxPrice ?? ''}
          onChange={(e) => {
            onChange({ ...filters, maxPrice: e.target.value, page: 1 });
          }}
        />
        <Select
          label="Sort by"
          options={SORT_OPTIONS}
          value={currentSortValue}
          onChange={(e) => {
            const [sort, order] = e.target.value.split(':') as [
              'startsAt' | 'price' | 'name',
              'asc' | 'desc',
            ];
            onChange({ ...filters, sort, order, page: 1 });
          }}
        />
        <div className="flex items-end">
          <div className="flex min-h-[44px] w-full items-center gap-2 rounded-lg bg-slate-50 px-3 text-xs text-slate-600">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span>Showing upcoming events only</span>
          </div>
        </div>
      </div>
    </section>
  );
}

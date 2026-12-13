import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Armchair, ArrowLeft, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState, type JSX } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Input } from '../components/Input';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import { Select } from '../components/Select';
import { CardSkeleton } from '../components/Skeleton';
import { EventStatusBadge } from '../features/admin/AdminStatusBadges';
import { addSeatsFormSchema, type AddSeatsFormValues } from '../features/admin/eventFormSchema';
import { useToast } from '../hooks/useToast';
import { eventsApi } from '../services/eventsApi';
import type { EventCategory, EventItem } from '../types/api';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import { formatCategoryLabel, formatCurrencyINR, formatEventDateTime } from '../utils/formatters';

type AdminEventStatusScope = 'all' | 'upcoming';

const VALID_CATEGORIES: readonly EventCategory[] = [
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'OTHER',
];

function isEventCategory(value: string | null): value is EventCategory {
  return value !== null && (VALID_CATEGORIES as readonly string[]).includes(value);
}

const CATEGORY_FILTER_OPTIONS = [
  { value: '', label: 'All categories' },
  { value: 'CONCERT', label: 'Concert' },
  { value: 'CONFERENCE', label: 'Conference' },
  { value: 'SPORTS', label: 'Sports' },
  { value: 'THEATRE', label: 'Theatre' },
  { value: 'OTHER', label: 'Other' },
];

export function AdminEventsPage(): JSX.Element {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [addSeatsTarget, setAddSeatsTarget] = useState<EventItem | null>(null);

  const filters = useMemo(() => {
    const pageRaw = Number.parseInt(searchParams.get('page') ?? '1', 10);
    const statusRaw = searchParams.get('status');
    const status: AdminEventStatusScope = statusRaw === 'upcoming' ? 'upcoming' : 'all';
    const categoryRaw = searchParams.get('category');
    const category: '' | EventCategory = isEventCategory(categoryRaw) ? categoryRaw : '';
    return {
      search: searchParams.get('search') ?? '',
      status,
      category,
      page: Number.isFinite(pageRaw) && pageRaw >= 1 ? pageRaw : 1,
    };
  }, [searchParams]);

  const updateParams = (next: {
    search?: string;
    status?: AdminEventStatusScope;
    category?: '' | EventCategory;
    page?: number;
  }): void => {
    const merged = {
      search: next.search !== undefined ? next.search : filters.search,
      status: next.status !== undefined ? next.status : filters.status,
      category: next.category !== undefined ? next.category : filters.category,
      page: next.page !== undefined ? next.page : filters.page,
    };
    const params = new URLSearchParams();
    if (merged.search.trim()) params.set('search', merged.search);
    if (merged.status === 'upcoming') params.set('status', 'upcoming');
    if (merged.category) params.set('category', merged.category);
    if (merged.page > 1) params.set('page', String(merged.page));
    setSearchParams(params, { replace: true });
  };

  const includePast = filters.status !== 'upcoming';
  const hasSearchQuery = Boolean(filters.search.trim() || filters.category);
  const hasAnyFilter = Boolean(
    filters.search.trim() || filters.category || filters.status !== 'all',
  );

  const eventsQuery = useQuery({
    queryKey: ['admin', 'events', filters.search, filters.status, filters.category, filters.page],
    queryFn: () =>
      hasSearchQuery
        ? eventsApi.search({
            ...(filters.search.trim() ? { name: filters.search.trim() } : {}),
            ...(filters.category ? { category: filters.category } : {}),
            includePast,
            page: filters.page,
            limit: 12,
          })
        : eventsApi.list(filters.page, 12, includePast),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => eventsApi.remove(id),
    onSuccess: () => {
      setDeleteTarget(null);
      showToast('Event deleted successfully.', 'success');
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (error) => {
      setDeleteTarget(null);
      showToast(getFriendlyErrorMessage(error), 'error');
    },
  });

  const addSeatsForm = useForm<AddSeatsFormValues>({
    resolver: zodResolver(addSeatsFormSchema),
    defaultValues: { seats: 10 },
  });

  const watchedSeats = addSeatsForm.watch('seats');
  const numericSeats =
    typeof watchedSeats === 'number' ? watchedSeats : Number.parseInt(String(watchedSeats), 10);
  const parsedAdditionalSeats =
    Number.isFinite(numericSeats) && numericSeats > 0 ? Math.floor(numericSeats) : 0;

  const openAddSeatsModal = (ev: EventItem): void => {
    addSeatsForm.reset({ seats: 10 });
    setAddSeatsTarget(ev);
  };

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => eventsApi.addSeats(id, seats),
    onSuccess: (updated) => {
      setAddSeatsTarget(null);
      addSeatsForm.reset({ seats: 10 });
      showToast(
        `Added seats to ${updated.name}. Available seats: ${String(updated.availableSeats)}.`,
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['event', updated.id] });
    },
    onError: (error) => {
      showToast(getFriendlyErrorMessage(error), 'error');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 sm:min-h-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Admin Dashboard
        </Link>

        <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
              Manage Events
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create, edit, delete events, and expand seat inventory.
            </p>
          </div>
          <Link
            to="/admin/events/new"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Event
          </Link>
        </div>
      </div>

      {/* Filter & search controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-end">
        <div className="flex-1">
          <Input
            label="Search events by name"
            type="search"
            placeholder="Filter events..."
            value={filters.search}
            onChange={(e) => {
              updateParams({ search: e.target.value, page: 1 });
            }}
          />
        </div>

        <div className="w-full sm:w-48">
          <Select
            label="Category"
            value={filters.category}
            onChange={(e) => {
              updateParams({ category: e.target.value as '' | EventCategory, page: 1 });
            }}
            options={CATEGORY_FILTER_OPTIONS}
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-800">Schedule</span>
          <div
            role="tablist"
            aria-label="Filter events by schedule"
            className="inline-flex w-full gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filters.status === 'all'}
              onClick={() => {
                updateParams({ status: 'all', page: 1 });
              }}
              className={`min-h-[44px] flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition sm:min-h-[34px] sm:flex-initial ${
                filters.status === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Events
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filters.status === 'upcoming'}
              onClick={() => {
                updateParams({ status: 'upcoming', page: 1 });
              }}
              className={`min-h-[44px] flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition sm:min-h-[34px] sm:flex-initial ${
                filters.status === 'upcoming'
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Upcoming Only
            </button>
          </div>
        </div>

        {hasAnyFilter && (
          <Button
            variant="ghost"
            size="md"
            onClick={() => {
              setSearchParams(new URLSearchParams(), { replace: true });
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Clear
          </Button>
        )}
      </div>

      {eventsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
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
          title="No events found"
          description={
            hasAnyFilter
              ? 'No events match your current filters.'
              : 'Create your first event to start selling tickets.'
          }
          action={
            hasAnyFilter ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchParams(new URLSearchParams(), { replace: true });
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Link
                to="/admin/events/new"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Event
              </Link>
            )
          }
        />
      ) : (
        <>
          {/* Mobile card view */}
          <div className="space-y-3 md:hidden">
            {eventsQuery.data.items.map((ev) => (
              <div
                key={ev.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="brand">{formatCategoryLabel(ev.category)}</Badge>
                      <span className="text-xs font-medium text-slate-500">{ev.eventCode}</span>
                    </div>
                    <p className="mt-1.5 font-semibold text-slate-900">{ev.name}</p>
                  </div>
                  <EventStatusBadge event={ev} />
                </div>
                <p className="mt-2 text-xs text-slate-600">{formatEventDateTime(ev.startsAt)}</p>
                <p className="mt-0.5 text-xs text-slate-500">{ev.venue}</p>
                <div className="mt-3 flex justify-between border-t border-slate-100 pt-2.5 text-sm">
                  <span className="font-semibold text-slate-900">
                    {formatCurrencyINR(ev.ticketPrice)}
                  </span>
                  <span className="font-medium text-slate-700">
                    {ev.availableSeats} / {ev.totalSeats} seats
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to={`/admin/events/${ev.id}/edit`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      openAddSeatsModal(ev);
                    }}
                  >
                    <Armchair className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Seats
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setDeleteTarget(ev);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table view */}
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Event</th>
                  <th className="px-4 py-3 font-semibold">Date & Venue</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Seats</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {eventsQuery.data.items.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{ev.name}</p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <span>{ev.eventCode}</span>
                        <span>·</span>
                        <span>{formatCategoryLabel(ev.category)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800">{formatEventDateTime(ev.startsAt)}</p>
                      <p className="text-xs text-slate-500">{ev.venue}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {formatCurrencyINR(ev.ticketPrice)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {ev.availableSeats} / {ev.totalSeats}
                    </td>
                    <td className="px-4 py-3">
                      <EventStatusBadge event={ev} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/admin/events/${ev.id}/edit`}
                          className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Link>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            openAddSeatsModal(ev);
                          }}
                        >
                          <Armchair className="h-3.5 w-3.5" aria-hidden="true" />
                          Add Seats
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setDeleteTarget(ev);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            meta={eventsQuery.data.meta}
            onPageChange={(nextPage) => {
              updateParams({ page: nextPage });
            }}
          />
        </>
      )}

      <Modal
        isOpen={Boolean(addSeatsTarget)}
        onClose={() => {
          setAddSeatsTarget(null);
        }}
        title={addSeatsTarget ? `Add seats to ${addSeatsTarget.name}` : 'Add seats'}
      >
        <form
          onSubmit={(e) => {
            void addSeatsForm.handleSubmit((values) => {
              if (addSeatsTarget) {
                addSeatsMutation.mutate({ id: addSeatsTarget.id, seats: values.seats });
              }
            })(e);
          }}
          className="space-y-4"
        >
          {addSeatsTarget && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Current seats</span>
                <span className="font-semibold text-slate-900">
                  {addSeatsTarget.availableSeats} available / {addSeatsTarget.totalSeats} total
                </span>
              </div>
              <div className="mt-1.5 flex justify-between border-t border-slate-200/70 pt-1.5">
                <span>After adding {parsedAdditionalSeats} seats</span>
                <span className="font-semibold text-brand-700">
                  {addSeatsTarget.availableSeats + parsedAdditionalSeats} available /{' '}
                  {addSeatsTarget.totalSeats + parsedAdditionalSeats} total
                </span>
              </div>
            </div>
          )}

          <Input
            label="Additional seats"
            type="number"
            min={1}
            required
            error={addSeatsForm.formState.errors.seats?.message}
            {...addSeatsForm.register('seats')}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setAddSeatsTarget(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={addSeatsMutation.isPending}>
              Add Seats
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
        }}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget.id);
          }
        }}
        isLoading={deleteMutation.isPending}
        variant="danger"
        title="Delete event?"
        confirmLabel="Delete Event"
        cancelLabel="Cancel"
        description={
          deleteTarget ? (
            <p>
              Are you sure you want to permanently delete <strong>{deleteTarget.name}</strong> (
              {deleteTarget.eventCode})? Events with any bookings cannot be deleted.
            </p>
          ) : null
        }
      />
    </div>
  );
}

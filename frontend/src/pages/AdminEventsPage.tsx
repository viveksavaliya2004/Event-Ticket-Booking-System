import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Armchair, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type JSX } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { Input } from '../components/Input';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import { CardSkeleton } from '../components/Skeleton';
import { addSeatsFormSchema, type AddSeatsFormValues } from '../features/admin/eventFormSchema';
import { useToast } from '../hooks/useToast';
import { eventsApi } from '../services/eventsApi';
import type { EventItem } from '../types/api';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import { formatCurrencyINR, formatEventDateTime } from '../utils/formatters';

export function AdminEventsPage(): JSX.Element {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [addSeatsTarget, setAddSeatsTarget] = useState<EventItem | null>(null);

  const eventsQuery = useQuery({
    queryKey: ['admin', 'events', searchTerm, page],
    queryFn: () =>
      searchTerm.trim()
        ? eventsApi.search({ name: searchTerm.trim(), includePast: true, page, limit: 12 })
        : eventsApi.list(page, 12, true),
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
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
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Event
        </Link>
      </div>

      <div className="max-w-md">
        <Input
          label="Search events by name"
          type="search"
          placeholder="Filter events..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setPage(1);
          }}
        />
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
          description="Create your first event to start selling tickets."
          action={
            <Link
              to="/admin/events/new"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Event
            </Link>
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
                  <div>
                    <p className="text-xs font-medium text-slate-500">{ev.eventCode}</p>
                    <p className="font-semibold text-slate-900">{ev.name}</p>
                  </div>
                  <Badge tone={ev.hasStarted ? 'neutral' : ev.isSoldOut ? 'danger' : 'success'}>
                    {ev.hasStarted ? 'Started' : ev.isSoldOut ? 'Sold out' : 'Upcoming'}
                  </Badge>
                </div>
                <p className="mt-2 text-xs text-slate-600">{formatEventDateTime(ev.startsAt)}</p>
                <div className="mt-2 flex justify-between text-sm">
                  <span>{formatCurrencyINR(ev.ticketPrice)}</span>
                  <span className="font-medium">
                    {ev.availableSeats} / {ev.totalSeats} seats
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    to={`/admin/events/${ev.id}/edit`}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setAddSeatsTarget(ev);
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
                      <p className="text-xs text-slate-500">{ev.eventCode}</p>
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
                      <Badge tone={ev.hasStarted ? 'neutral' : ev.isSoldOut ? 'danger' : 'success'}>
                        {ev.hasStarted ? 'Started' : ev.isSoldOut ? 'Sold out' : 'Upcoming'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/admin/events/${ev.id}/edit`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Link>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setAddSeatsTarget(ev);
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

          <Pagination meta={eventsQuery.data.meta} onPageChange={setPage} />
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

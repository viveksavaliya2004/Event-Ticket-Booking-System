import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useEffect, type JSX } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { ErrorState } from '../components/ErrorState';
import { Input } from '../components/Input';
import { Select } from '../components/Select';
import { CardSkeleton } from '../components/Skeleton';
import { Textarea } from '../components/Textarea';
import { eventFormSchema, type EventFormValues } from '../features/admin/eventFormSchema';
import { useToast } from '../hooks/useToast';
import { eventsApi } from '../services/eventsApi';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import {
  combineLocalDateAndTimeToIso,
  toLocalDateInput,
  toLocalTimeInput,
} from '../utils/formatters';

const CATEGORY_OPTIONS = [
  { value: 'CONCERT', label: 'Concert' },
  { value: 'CONFERENCE', label: 'Conference' },
  { value: 'SPORTS', label: 'Sports' },
  { value: 'THEATRE', label: 'Theatre' },
  { value: 'OTHER', label: 'Other' },
];

export function AdminEventFormPage(): JSX.Element {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const existingQuery = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventsApi.getById(id ?? ''),
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    mode: 'onBlur',
    defaultValues: {
      category: 'CONCERT',
      ticketPrice: 500,
      totalSeats: 100,
      eventDate: '',
      eventTime: '19:00',
      imageUrl: '',
    },
  });

  useEffect(() => {
    if (existingQuery.data) {
      const ev = existingQuery.data;
      reset({
        eventCode: ev.eventCode,
        name: ev.name,
        description: ev.description,
        venue: ev.venue,
        category: ev.category,
        eventDate: toLocalDateInput(ev.startsAt),
        eventTime: toLocalTimeInput(ev.startsAt),
        ticketPrice: Number.parseFloat(ev.ticketPrice),
        totalSeats: ev.totalSeats,
        imageUrl: ev.imageUrl ?? '',
      });
    }
  }, [existingQuery.data, reset]);

  const saveMutation = useMutation({
    mutationFn: (values: EventFormValues) => {
      const payload = {
        eventCode: values.eventCode,
        name: values.name,
        description: values.description,
        venue: values.venue,
        category: values.category,
        startsAt: combineLocalDateAndTimeToIso(values.eventDate, values.eventTime),
        ticketPrice: values.ticketPrice,
        totalSeats: values.totalSeats,
        imageUrl: values.imageUrl ? values.imageUrl : null,
      };
      return isEdit && id ? eventsApi.update(id, payload) : eventsApi.create(payload);
    },
    onSuccess: (saved) => {
      showToast(isEdit ? `Updated "${saved.name}".` : `Created event "${saved.name}".`, 'success');
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['event', saved.id] });
      void navigate('/admin/events');
    },
    onError: (error) => {
      showToast(getFriendlyErrorMessage(error), 'error');
    },
  });

  const bookedSeats = existingQuery.data
    ? Math.max(0, existingQuery.data.totalSeats - existingQuery.data.availableSeats)
    : 0;

  const onFormSubmit = (values: EventFormValues): void => {
    const startsAtIso = combineLocalDateAndTimeToIso(values.eventDate, values.eventTime);
    if (!isEdit && new Date(startsAtIso).getTime() <= Date.now()) {
      setError('eventDate', { message: 'Event date and time must be in the future' });
      return;
    }
    if (isEdit && values.totalSeats < bookedSeats) {
      setError('totalSeats', {
        message: `Total seats cannot be lower than already booked seats (${String(bookedSeats)})`,
      });
      return;
    }
    saveMutation.mutate(values);
  };

  if (isEdit && existingQuery.isLoading) {
    return (
      <div className="mx-auto max-w-2xl">
        <CardSkeleton />
      </div>
    );
  }

  if (isEdit && existingQuery.isError) {
    return (
      <div className="mx-auto max-w-2xl">
        <ErrorState
          message={getFriendlyErrorMessage(existingQuery.error)}
          onRetry={() => {
            void existingQuery.refetch();
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        to="/admin/events"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 sm:min-h-0"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Manage Events
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-heading text-2xl font-bold text-slate-900">
          {isEdit ? 'Edit Event' : 'Create New Event'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {isEdit
            ? 'Update event details, price, or total seat capacity.'
            : 'Publish a new event to the catalog.'}
        </p>

        <form
          onSubmit={(e) => {
            void handleSubmit(onFormSubmit)(e);
          }}
          noValidate
          className="mt-6 space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Event Code"
              required
              placeholder="CON-2026-01"
              helperText="Unique code (letters, numbers, hyphens)"
              error={errors.eventCode?.message}
              {...register('eventCode')}
            />
            <Select
              label="Category"
              required
              options={CATEGORY_OPTIONS}
              error={errors.category?.message}
              {...register('category')}
            />
          </div>

          <Input
            label="Event Name"
            required
            placeholder="Arijit Singh Live"
            error={errors.name?.message}
            {...register('name')}
          />

          <Input
            label="Venue"
            required
            placeholder="DY Patil Stadium, Navi Mumbai"
            error={errors.venue?.message}
            {...register('venue')}
          />

          <Textarea
            label="Description"
            required
            rows={4}
            placeholder="Describe the event, artists, schedule, and highlights..."
            error={errors.description?.message}
            {...register('description')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Event Date"
              type="date"
              required
              error={errors.eventDate?.message}
              {...register('eventDate')}
            />
            <Input
              label="Start Time"
              type="time"
              required
              error={errors.eventTime?.message}
              {...register('eventTime')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Ticket Price (₹)"
              type="number"
              step="0.01"
              min="0"
              required
              error={errors.ticketPrice?.message}
              {...register('ticketPrice')}
            />
            <Input
              label="Total Seats"
              type="number"
              min={isEdit ? Math.max(1, bookedSeats) : 1}
              required
              helperText={
                isEdit && existingQuery.data
                  ? `${String(bookedSeats)} seat(s) booked · ${String(existingQuery.data.availableSeats)} currently available`
                  : undefined
              }
              error={errors.totalSeats?.message}
              {...register('totalSeats')}
            />
          </div>

          <Input
            label="Cover Image URL (optional)"
            type="url"
            placeholder="https://images.unsplash.com/..."
            helperText="Optional HTTPS URL; a themed gradient banner is displayed if left blank."
            error={errors.imageUrl?.message}
            {...register('imageUrl')}
          />

          <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
            <Link
              to="/admin/events"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <Button type="submit" size="md" isLoading={isSubmitting || saveMutation.isPending}>
              {isEdit ? 'Save Changes' : 'Create Event'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

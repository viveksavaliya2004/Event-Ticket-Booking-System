import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  CalendarCheck2,
  Check,
  Compass,
  Copy,
  LogOut,
  Mail,
  Shield,
  Ticket,
} from 'lucide-react';
import { useState, type JSX } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { bookingsApi } from '../services/bookingsApi';
import { formatEventDateOnly } from '../utils/formatters';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return (parts[0]?.[0] ?? 'U').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export function ProfilePage(): JSX.Element {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const bookingsSummaryQuery = useQuery({
    queryKey: ['bookings', 'me', 'profile-summary'],
    queryFn: () => bookingsApi.listMine(undefined, 1, 50),
    enabled: Boolean(user),
  });

  if (!user) return <></>;

  const handleLogout = async (): Promise<void> => {
    await logout();
    void navigate('/login');
  };

  const handleCopyId = (): void => {
    void navigator.clipboard.writeText(user.id);
    setCopied(true);
    showToast('Account ID copied to clipboard.', 'info');
    window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  const totalBookings = bookingsSummaryQuery.data?.meta.total ?? 0;
  const confirmedBookings =
    bookingsSummaryQuery.data?.items.filter((b) => b.status === 'CONFIRMED').length ?? 0;
  const upcomingTickets =
    bookingsSummaryQuery.data?.items
      .filter((b) => b.canCancel)
      .reduce((sum, b) => sum + b.tickets, 0) ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">Your Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your ApnaBooking account details and review your ticket activity.
        </p>
      </div>

      {/* Hero profile card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="h-24 bg-gradient-to-r from-brand-600 via-indigo-600 to-violet-600 sm:h-28" />

        <div className="px-6 pb-6 sm:px-8">
          <div className="-mt-10 flex flex-col justify-between gap-4 sm:-mt-12 sm:flex-row sm:items-end">
            <div className="flex items-end gap-4">
              <div
                aria-hidden="true"
                className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-brand-50 font-heading text-2xl font-bold text-brand-700 shadow-md sm:h-24 sm:w-24"
              >
                {getInitials(user.name)}
              </div>
              <div className="pb-1">
                <h2 className="font-heading text-xl font-bold text-slate-900 sm:text-2xl">
                  {user.name}
                </h2>
                <p className="flex items-center gap-1.5 text-sm text-slate-600">
                  <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  {user.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pb-1">
              <Badge tone={user.role === 'ADMIN' ? 'brand' : 'success'}>
                {user.role === 'ADMIN' ? (
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {user.role === 'ADMIN' ? 'Administrator' : 'Verified Member'}
              </Badge>
            </div>
          </div>

          {/* Activity summary strip */}
          <div className="mt-6 grid grid-cols-3 gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Bookings</p>
              <p className="mt-1 font-heading text-xl font-bold text-slate-900">
                {bookingsSummaryQuery.isLoading ? '—' : totalBookings}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Confirmed</p>
              <p className="mt-1 font-heading text-xl font-bold text-success-600">
                {bookingsSummaryQuery.isLoading ? '—' : confirmedBookings}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Upcoming Tickets</p>
              <p className="mt-1 font-heading text-xl font-bold text-brand-600">
                {bookingsSummaryQuery.isLoading ? '—' : upcomingTickets}
              </p>
            </div>
          </div>

          {/* Structured metadata */}
          <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-6 text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3.5">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Account ID
              </dt>
              <dd className="mt-1.5 flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs text-slate-800">{user.id}</span>
                <button
                  type="button"
                  onClick={handleCopyId}
                  aria-label="Copy account ID"
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-success-600" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </dd>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3.5">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Member Since
              </dt>
              <dd className="mt-1.5 flex items-center gap-2 font-medium text-slate-900">
                <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                {formatEventDateOnly(user.createdAt)}
              </dd>
            </div>
          </dl>

          {/* Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
            <Link
              to="/events"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              Browse Events
            </Link>
            <Link
              to="/bookings"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
            >
              <Ticket className="h-4 w-4" aria-hidden="true" />
              My Bookings
            </Link>
            {user.role === 'ADMIN' && (
              <Link
                to="/admin"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                Admin Dashboard
              </Link>
            )}
            <Button
              variant="danger"
              onClick={() => {
                void handleLogout();
              }}
              className="sm:ml-auto"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Log out
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

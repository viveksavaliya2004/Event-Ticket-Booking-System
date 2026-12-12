import { LogOut, Mail, Shield, Ticket, User as UserIcon } from 'lucide-react';
import type { JSX } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { useAuth } from '../hooks/useAuth';
import { formatEventDateOnly } from '../utils/formatters';

export function ProfilePage(): JSX.Element {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return <></>;

  const handleLogout = (): void => {
    logout();
    void navigate('/login');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">Your Profile</h1>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <UserIcon className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-heading text-xl font-semibold text-slate-900">{user.name}</h2>
              <p className="flex items-center gap-1.5 text-sm text-slate-600">
                <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
                {user.email}
              </p>
            </div>
          </div>
          <Badge tone={user.role === 'ADMIN' ? 'brand' : 'neutral'}>
            {user.role === 'ADMIN' && <Shield className="h-3.5 w-3.5" aria-hidden="true" />}
            {user.role}
          </Badge>
        </div>

        <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-6 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Account ID</dt>
            <dd className="mt-0.5 font-mono text-xs text-slate-800">{user.id}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Member since</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {formatEventDateOnly(user.createdAt)}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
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
          <Button variant="danger" onClick={handleLogout} className="ml-auto">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Log out
          </Button>
        </div>
      </div>
    </div>
  );
}

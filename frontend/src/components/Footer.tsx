import { Ticket } from 'lucide-react';
import type { JSX } from 'react';
import { Link } from 'react-router-dom';

export function Footer(): JSX.Element {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 font-medium text-slate-800">
          <Ticket className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <span>ApnaBooking · Reliable Event Ticketing</span>
        </div>
        <div className="flex items-center gap-6">
          <Link to="/events" className="hover:text-slate-900">
            Browse Events
          </Link>
          <Link to="/bookings" className="hover:text-slate-900">
            My Bookings
          </Link>
          <span className="text-slate-400">© {new Date().getFullYear()} ApnaBooking</span>
        </div>
      </div>
    </footer>
  );
}

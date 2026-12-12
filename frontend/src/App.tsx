import type { JSX } from 'react';

export default function App(): JSX.Element {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="font-heading text-2xl font-bold text-slate-900">Event Ticket Booking</h1>
        <p className="mt-2 text-sm text-slate-600">
          Application setup complete. Features coming in Phase 6 and Phase 7.
        </p>
      </div>
    </main>
  );
}

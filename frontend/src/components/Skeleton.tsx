import type { JSX } from 'react';

export function CardSkeleton(): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="h-40 w-full rounded-xl bg-slate-200" />
      <div className="mt-4 h-5 w-3/4 rounded bg-slate-200" />
      <div className="mt-2 h-4 w-1/2 rounded bg-slate-200" />
      <div className="mt-4 flex justify-between">
        <div className="h-5 w-20 rounded bg-slate-200" />
        <div className="h-5 w-24 rounded bg-slate-200" />
      </div>
      <div className="mt-4 h-10 w-full rounded-lg bg-slate-200" />
    </div>
  );
}

export function StatCardSkeleton(): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="h-4 w-28 rounded bg-slate-200" />
      <div className="mt-3 h-8 w-16 rounded bg-slate-200" />
    </div>
  );
}

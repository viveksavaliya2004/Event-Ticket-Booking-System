import { ArrowRight, CalendarCheck2, ShieldCheck, Sparkles, Ticket } from 'lucide-react';
import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function LandingPage(): JSX.Element {
  const { user } = useAuth();

  return (
    <div className="space-y-16 py-4">
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white px-6 py-12 shadow-sm sm:px-10 sm:py-16 lg:px-14">
        <div className="max-w-2xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Concerts · Conferences · Sports · Theatre</span>
          </div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Book live experiences with guaranteed seat availability.
          </h1>
          <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
            Browse upcoming shows, lock in your tickets at transparent prices, and manage your
            bookings effortlessly with instant confirmation and atomic seat protection.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {user ? (
              <Link
                to="/events"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-base font-medium text-white shadow-sm transition hover:bg-brand-700"
              >
                Browse Upcoming Events
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-base font-medium text-white shadow-sm transition hover:bg-brand-700"
                >
                  Create Free Account
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3 text-base font-medium text-slate-800 shadow-sm transition hover:bg-slate-50"
                >
                  Log In
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="features-heading" className="space-y-6">
        <h2 id="features-heading" className="font-heading text-2xl font-bold text-slate-900">
          Why EventBook
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-heading text-lg font-semibold text-slate-900">
              Zero Overselling
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Atomic PostgreSQL seat reservations guarantee your tickets are yours the moment you
              confirm, even during high-demand drops.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-heading text-lg font-semibold text-slate-900">
              Transparent Pricing
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              See exact per-ticket pricing and total cost upfront before confirming. Your booking
              locks in the price at checkout.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:col-span-2 lg:col-span-1">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-heading text-lg font-semibold text-slate-900">
              Instant Cancellations
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Plans changed? Cancel confirmed bookings anytime before the event starts and seats
              return to availability immediately.
            </p>
          </article>
        </div>
      </section>
    </div>
  );
}

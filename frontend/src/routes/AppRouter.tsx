import type { JSX } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { NotFoundPage } from '../pages/NotFoundPage';
import { AdminRoute } from './AdminRoute';
import { ProtectedRoute } from './ProtectedRoute';

function PlaceholderPage({ title }: { title: string }): JSX.Element {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="font-heading text-2xl font-bold text-slate-900">{title}</h1>
    </section>
  );
}

export function AppRouter(): JSX.Element {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<PlaceholderPage title="EventBook — Discover Live Events" />} />
        <Route path="/register" element={<PlaceholderPage title="Create Account" />} />
        <Route path="/login" element={<PlaceholderPage title="Log In" />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/events" element={<PlaceholderPage title="Upcoming Events" />} />
          <Route path="/events/:id" element={<PlaceholderPage title="Event Details" />} />
          <Route path="/bookings" element={<PlaceholderPage title="My Bookings" />} />
          <Route path="/profile" element={<PlaceholderPage title="Profile" />} />
        </Route>

        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<PlaceholderPage title="Admin Dashboard" />} />
          <Route path="/admin/events" element={<PlaceholderPage title="Manage Events" />} />
          <Route path="/admin/events/new" element={<PlaceholderPage title="Create Event" />} />
          <Route path="/admin/events/:id/edit" element={<PlaceholderPage title="Edit Event" />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

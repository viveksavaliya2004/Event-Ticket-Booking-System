import { lazy, Suspense, type JSX } from 'react';
import { Route, Routes } from 'react-router-dom';
import { CardSkeleton } from '../components/Skeleton';
import { AppLayout } from '../layouts/AppLayout';
import { BookingsPage } from '../pages/BookingsPage';
import { EventDetailsPage } from '../pages/EventDetailsPage';
import { EventsPage } from '../pages/EventsPage';
import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ProfilePage } from '../pages/ProfilePage';
import { RegisterPage } from '../pages/RegisterPage';
import { AdminRoute } from './AdminRoute';
import { ProtectedRoute } from './ProtectedRoute';

const AdminDashboardPage = lazy(() =>
  import('../pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const AdminEventsPage = lazy(() =>
  import('../pages/AdminEventsPage').then((m) => ({ default: m.AdminEventsPage })),
);
const AdminEventFormPage = lazy(() =>
  import('../pages/AdminEventFormPage').then((m) => ({ default: m.AdminEventFormPage })),
);

function LazyAdminFallback(): JSX.Element {
  return (
    <div className="mx-auto max-w-4xl">
      <CardSkeleton />
    </div>
  );
}

export function AppRouter(): JSX.Element {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:id" element={<EventDetailsPage />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        <Route element={<AdminRoute />}>
          <Route
            path="/admin"
            element={
              <Suspense fallback={<LazyAdminFallback />}>
                <AdminDashboardPage />
              </Suspense>
            }
          />
          <Route
            path="/admin/events"
            element={
              <Suspense fallback={<LazyAdminFallback />}>
                <AdminEventsPage />
              </Suspense>
            }
          />
          <Route
            path="/admin/events/new"
            element={
              <Suspense fallback={<LazyAdminFallback />}>
                <AdminEventFormPage />
              </Suspense>
            }
          />
          <Route
            path="/admin/events/:id/edit"
            element={
              <Suspense fallback={<LazyAdminFallback />}>
                <AdminEventFormPage />
              </Suspense>
            }
          />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

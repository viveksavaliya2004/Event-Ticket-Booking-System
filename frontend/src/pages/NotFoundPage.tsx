import { Compass } from 'lucide-react';
import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';

export function NotFoundPage(): JSX.Element {
  return (
    <div className="py-12">
      <EmptyState
        icon={<Compass className="h-6 w-6" aria-hidden="true" />}
        title="Page not found"
        description="The page you are looking for does not exist or has been moved."
        action={
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
          >
            Back to Home
          </Link>
        }
      />
    </div>
  );
}

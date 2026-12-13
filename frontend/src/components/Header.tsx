import { LogOut, Menu, Shield, Ticket, User as UserIcon, X } from 'lucide-react';
import { useCallback, useRef, useState, type JSX } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { Button } from './Button';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium transition md:min-h-[36px] ${
    isActive
      ? 'bg-brand-50 text-brand-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;
}

export function Header(): JSX.Element {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  useFocusTrap(drawerRef, drawerOpen, closeDrawer);

  const handleLogout = async (): Promise<void> => {
    setDrawerOpen(false);
    await logout();
    void navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to={user ? '/events' : '/'}
          className="flex items-center gap-2 font-heading text-lg font-bold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-violet-600 text-white shadow-sm">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="tracking-tight">ApnaBooking</span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Primary" className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <NavLink to="/events" className={navLinkClass}>
                Events
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
              {user.role === 'ADMIN' && (
                <NavLink to="/admin" className={navLinkClass}>
                  <span className="inline-flex items-center gap-1.5">
                    <Shield className="h-4 w-4" aria-hidden="true" />
                    Admin
                  </span>
                </NavLink>
              )}
              <div className="mx-2 h-5 w-px bg-slate-200" aria-hidden="true" />
              <NavLink to="/profile" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <UserIcon className="h-4 w-4" aria-hidden="true" />
                  {user.name}
                </span>
              </NavLink>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void handleLogout();
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Logout
              </Button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navLinkClass}>
                Log in
              </NavLink>
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700 md:min-h-[40px]"
              >
                Get Started
              </Link>
            </>
          )}
        </nav>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(true);
          }}
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 md:hidden"
        >
          <Menu className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      {/* Mobile slide-in drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 md:hidden"
          onClick={() => {
            setDrawerOpen(false);
          }}
        >
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
            }}
            className="flex h-full w-72 flex-col bg-white p-5 shadow-xl focus:outline-none"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <span className="font-heading text-base font-bold text-slate-900">Menu</span>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                }}
                aria-label="Close navigation menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Mobile" className="mt-4 flex flex-1 flex-col gap-2">
              {user ? (
                <>
                  <NavLink
                    to="/events"
                    onClick={() => {
                      setDrawerOpen(false);
                    }}
                    className={navLinkClass}
                  >
                    Events
                  </NavLink>
                  <NavLink
                    to="/bookings"
                    onClick={() => {
                      setDrawerOpen(false);
                    }}
                    className={navLinkClass}
                  >
                    My Bookings
                  </NavLink>
                  {user.role === 'ADMIN' && (
                    <NavLink
                      to="/admin"
                      onClick={() => {
                        setDrawerOpen(false);
                      }}
                      className={navLinkClass}
                    >
                      Admin Dashboard
                    </NavLink>
                  )}
                  <NavLink
                    to="/profile"
                    onClick={() => {
                      setDrawerOpen(false);
                    }}
                    className={navLinkClass}
                  >
                    Profile ({user.name})
                  </NavLink>
                  <div className="mt-auto border-t border-slate-200 pt-4">
                    <Button
                      variant="secondary"
                      className="w-full"
                      onClick={() => {
                        void handleLogout();
                      }}
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Logout
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <NavLink
                    to="/login"
                    onClick={() => {
                      setDrawerOpen(false);
                    }}
                    className={navLinkClass}
                  >
                    Log in
                  </NavLink>
                  <NavLink
                    to="/register"
                    onClick={() => {
                      setDrawerOpen(false);
                    }}
                    className={navLinkClass}
                  >
                    Create Account
                  </NavLink>
                </>
              )}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}

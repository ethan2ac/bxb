import { Outlet, Link, NavLink, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Search, LogOut, MoreHorizontal } from 'lucide-react';
import { ToastContainer } from './Toast';
import { Modal } from './Modal';
import { CommandPalette } from './CommandPalette';
import { useAuthStore } from '../store/auth';
import { navSections, mobileTabs, settingsEntry, adminEntry, allPages, type NavEntry } from './navigation';

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

function initials(name: string | undefined): string {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function SidebarLink({ item }: { item: NavEntry }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `flex min-h-9 items-center gap-3 rounded-input px-3 text-sm font-medium transition-colors ${
          isActive ? 'bg-accent-soft text-ink' : 'text-muted hover:bg-paper-3 hover:text-ink'
        }`
      }
    >
      <item.icon className="h-4 w-4 flex-none" />
      {item.label}
    </NavLink>
  );
}

function Wordmark({ className = '' }: { className?: string }) {
  return (
    <Link to="/" aria-label="PYB Attendance, home" className={`font-display font-bold tracking-tight text-ink ${className}`}>
      PYB Attendance
    </Link>
  );
}

function UserAvatar({ name }: { name: string | undefined }) {
  return (
    <span className="flex h-9 w-9 flex-none items-center justify-center rounded-pill bg-paper-3 text-xs font-medium text-ink-2">
      {initials(name)}
    </span>
  );
}

const tabClass = (active: boolean) =>
  `flex flex-col items-center justify-center gap-0.5 text-xs font-medium ${active ? 'text-ink' : 'text-muted'}`;

export function Layout() {
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const isOwner = user?.role === 'owner';
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Any navigation (tab tap, palette jump, in-page link) dismisses overlays.
  useEffect(() => {
    setMoreOpen(false);
    setPaletteOpen(false);
  }, [location.pathname]);

  const tabPaths = new Set(mobileTabs.map((t) => t.to));
  const moreItems = [
    ...navSections.flatMap((s) => s.items).filter((i) => !tabPaths.has(i.to)),
    settingsEntry,
    ...(isOwner ? [adminEntry] : []),
  ];
  const moreActive = moreItems.some((i) => location.pathname.startsWith(i.to));

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-nav hidden w-60 flex-col border-r border-rule bg-paper-2 lg:flex">
        <div className="flex h-16 flex-none items-center px-6">
          <Wordmark className="text-lg" />
        </div>

        <div className="px-3">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex min-h-10 w-full items-center gap-3 rounded-input border border-edge bg-surface px-3 text-left text-sm text-muted transition-colors hover:text-ink"
          >
            <Search className="h-4 w-4 flex-none" />
            <span className="flex-1">Search…</span>
            <kbd className="font-sans text-xs">{IS_MAC ? '⌘' : 'Ctrl'}&nbsp;K</kbd>
          </button>
        </div>

        <nav className="mt-5 flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Main">
          {navSections.map((section) => (
            <div key={section.label}>
              <p className="px-3 pb-1 text-xs text-muted">{section.label}</p>
              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <SidebarLink key={item.to} item={item} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-0.5 border-t border-rule px-3 py-3">
          {isOwner && <SidebarLink item={adminEntry} />}
          <SidebarLink item={settingsEntry} />
          <div className="flex items-center gap-3 pl-2 pt-2">
            <UserAvatar name={user?.name} />
            <div className="min-w-0 flex-1 text-sm leading-tight">
              <p className="truncate font-medium text-ink">{user?.name}</p>
              <p className="capitalize text-muted">{user?.role}</p>
            </div>
            <button type="button" onClick={logout} className="btn btn-icon" aria-label="Log out" title="Log out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="sticky top-0 z-nav flex h-14 items-center justify-between border-b border-rule bg-paper pl-4 pr-2 lg:hidden">
        <Wordmark className="text-base" />
        <button type="button" onClick={() => setPaletteOpen(true)} className="btn btn-icon" aria-label="Search">
          <Search className="h-5 w-5" />
        </button>
      </header>

      <div className="lg:pl-60">
        <main className="mx-auto w-full max-w-[1200px] px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-8">
          <Outlet />
        </main>
      </div>

      {/* Phone tab bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-nav border-t border-rule bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Main"
      >
        <div className="grid h-16 grid-cols-5">
          {mobileTabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.end} className={({ isActive }) => tabClass(isActive)}>
              {({ isActive }) => (
                <>
                  <span className={`flex h-7 w-12 items-center justify-center rounded-pill ${isActive ? 'bg-accent-soft' : ''}`}>
                    <tab.icon className="h-5 w-5" />
                  </span>
                  {tab.label}
                </>
              )}
            </NavLink>
          ))}
          <button type="button" onClick={() => setMoreOpen(true)} className={tabClass(moreActive)}>
            <span className={`flex h-7 w-12 items-center justify-center rounded-pill ${moreActive ? 'bg-accent-soft' : ''}`}>
              <MoreHorizontal className="h-5 w-5" />
            </span>
            More
          </button>
        </div>
      </nav>

      {/* Everything the tab bar has no room for */}
      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="More">
        <div className="flex items-center gap-3 pb-4">
          <UserAvatar name={user?.name} />
          <div className="text-sm leading-tight">
            <p className="font-medium">{user?.name}</p>
            <p className="capitalize text-muted">{user?.role}</p>
          </div>
        </div>
        <div className="rows border-y border-rule">
          {moreItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex min-h-[52px] items-center gap-3 font-medium ${isActive ? 'text-accent' : 'text-ink-2'}`
              }
            >
              <item.icon className="h-5 w-5 flex-none" />
              {item.label}
            </NavLink>
          ))}
        </div>
        <button type="button" onClick={logout} className="flex min-h-[52px] w-full items-center gap-3 font-medium text-danger">
          <LogOut className="h-5 w-5" />
          Log out
        </button>
      </Modal>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} pages={allPages(isOwner)} />
      <ToastContainer />
    </div>
  );
}

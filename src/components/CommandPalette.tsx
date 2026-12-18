import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search, User } from 'lucide-react';
import { api } from '../lib/api';
import { useModalFocus } from '../hooks/useModalFocus';
import { displayName } from '../utils/students';
import type { Student } from '../types';
import type { NavEntry } from './navigation';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  pages: NavEntry[];
}

interface PaletteItem {
  key: string;
  label: string;
  hint?: string;
  to: string;
  icon: NavEntry['icon'];
  group: 'Pages' | 'Students';
}

const MAX_STUDENT_RESULTS = 8;

// Ctrl/⌘K jump-to-anything — the Linear/Vercel/GitHub pattern. Finding one
// student among dozens otherwise means opening Students, typing in its
// search box, then clicking through; this gets there in a keystroke from
// any page.
export function CommandPalette({ open, onClose, pages }: CommandPaletteProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useModalFocus(open, inputRef);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [students, setStudents] = useState<Student[] | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    // Fetched fresh per open (cheap, one request) so a student added a minute
    // ago is findable without a page reload.
    api
      .get<Student[]>('/api/students')
      .then(setStudents)
      .catch(() => setStudents([]));
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const pageItems: PaletteItem[] = pages
      .filter((p) => !q || p.label.toLowerCase().includes(q))
      .map((p) => ({ key: `page:${p.to}`, label: p.label, to: p.to, icon: p.icon, group: 'Pages' }));
    const studentItems: PaletteItem[] = q
      ? (students || [])
          .filter((s) => displayName(s).toLowerCase().includes(q))
          .slice(0, MAX_STUDENT_RESULTS)
          .map((s) => ({
            key: `student:${s.id}`,
            label: displayName(s),
            hint: [s.group_name, s.level !== s.group_name ? s.level : null].filter(Boolean).join(', '),
            to: `/students/${s.id}`,
            icon: User,
            group: 'Students',
          }))
      : [];
    // Students first once the user is typing — a name is the more likely
    // target than a page they can already see in the sidebar.
    return q ? [...studentItems, ...pageItems] : pageItems;
  }, [query, students, pages]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (!open) return null;

  const select = (item: PaletteItem | undefined) => {
    if (!item) return;
    onClose();
    navigate(item.to);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      select(items[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  let lastGroup: PaletteItem['group'] | null = null;

  return createPortal(
    <div className="fixed inset-0 z-modal flex items-start justify-center px-4 pt-[12vh]" onKeyDown={handleKeyDown}>
      <div className="absolute inset-0 bg-scrim" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="relative w-full max-w-xl overflow-hidden rounded-card bg-surface shadow-overlay"
      >
        <div className="flex items-center gap-3 border-b border-rule pl-4 pr-2">
          <Search className="h-4 w-4 flex-none text-muted" />
          <input
            ref={inputRef}
            // autoFocus rather than focusing in an effect: the input mounts
            // with the palette, so this focuses synchronously and keys typed
            // straight after Ctrl+K aren't dropped.
            autoFocus
            name="palette-search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students or jump to a page…"
            className="h-14 w-full min-w-0 bg-transparent text-ink -outline-offset-2 placeholder:text-muted"
            role="combobox"
            aria-label="Search students or jump to a page"
            aria-expanded="true"
            aria-controls="command-palette-list"
          />
          <button type="button" onClick={onClose} className="btn btn-quiet">
            Close
          </button>
        </div>

        <div ref={listRef} id="command-palette-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-3 py-8 text-sm text-muted">
              {students === null ? 'Loading…' : `No results for “${query}”`}
            </p>
          ) : (
            items.map((item, index) => {
              const showGroup = item.group !== lastGroup;
              lastGroup = item.group;
              const active = index === activeIndex;
              return (
                <div key={item.key}>
                  {showGroup && <p className="px-3 pb-1 pt-2 text-sm text-muted">{item.group}</p>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-index={index}
                    onMouseMove={() => setActiveIndex(index)}
                    onClick={() => select(item)}
                    className={`flex min-h-11 w-full items-center gap-3 rounded-input px-3 text-left text-sm ${
                      active ? 'bg-accent-soft text-ink' : 'text-ink-2'
                    }`}
                  >
                    <item.icon className="h-4 w-4 flex-none" />
                    <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                    {item.hint && <span className="flex-none text-ink-2">{item.hint}</span>}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden gap-5 border-t border-rule px-4 py-2.5 text-xs text-muted sm:flex">
          <span>Up and down to move</span>
          <span>Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

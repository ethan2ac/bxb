import { useEffect, useRef, type RefObject } from 'react';

// Counted, because the search palette can open over a form and the two may
// close in either order; the page must never be left switched off.
let openCount = 0;

// While a pop-up is open: the page behind it can't be reached by keyboard or
// screen reader, focus starts inside, and goes back to where it was on close.
// Pop-ups must render outside #root (they portal to document.body).
export function useModalFocus(open: boolean, focusRef: RefObject<HTMLElement>) {
  const opener = useRef<Element | null>(null);
  // Read while rendering: an autoFocus field takes focus before effects run.
  if (!open) opener.current = null;
  else opener.current ??= document.activeElement;

  useEffect(() => {
    if (!open) return;
    const root = document.getElementById('root');
    const from = opener.current;
    openCount++;
    if (root) root.inert = true;
    const target = focusRef.current;
    if (target && !target.contains(document.activeElement)) target.focus();
    return () => {
      openCount--;
      if (root) root.inert = openCount > 0;
      if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true });
    };
  }, [open, focusRef]);
}

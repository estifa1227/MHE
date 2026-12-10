import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Scrolls to a matching hash anchor smoothly, or resets window and any inner
 * scroll containers immediately to the top for standard route navigations.
 */
export function scrollToRoutePosition(hash: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  if (hash) {
    const rawId = hash.startsWith('#') ? hash.slice(1) : hash;
    let decodedId = rawId;
    try {
      decodedId = rawId ? decodeURIComponent(rawId) : '';
    } catch {
      decodedId = rawId;
    }
    const target = decodedId ? document.getElementById(decodedId) : null;
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
  }

  window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;

  if (typeof document.querySelectorAll === 'function') {
    const containers = document.querySelectorAll<HTMLElement>(
      'main, [data-scroll-container]',
    );
    containers.forEach((el) => {
      if (el.scrollTop !== 0) {
        el.scrollTop = 0;
      }
    });
  }
}

export function ScrollToTop() {
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    scrollToRoutePosition(hash);
  }, [pathname, search, hash]);

  return null;
}

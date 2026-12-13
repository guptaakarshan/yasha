import { useSyncExternalStore } from 'react';
export function navigate(url, replace = false) {
  window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
const subscribe = callback => { window.addEventListener('popstate', callback); return () => window.removeEventListener('popstate', callback); };
export function useRoute() { return useSyncExternalStore(subscribe, () => window.location.pathname + window.location.search); }
export const categorySlug = name => name.toLowerCase().replaceAll(' ', '-');

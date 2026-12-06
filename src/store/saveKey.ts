/** localStorage key for a save. `?save=<slot>` in the URL uses a separate slot (handy for testing). */
export function saveKey(base: string): string {
  const slot = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('save') : null;
  return slot ? `${base}--${slot.replace(/[^\w-]/g, '')}` : base;
}

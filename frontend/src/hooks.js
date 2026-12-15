import { useEffect } from 'react';
import { getSocket } from './api';
// Auto-sync: re-run `fn` whenever the server says data changed (no manual refresh)
export function useLive(event, fn) {
  useEffect(() => {
    const s = getSocket();
    s.on(event, fn);
    return () => s.off(event, fn);
  }, [event, fn]);
}
export const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
export const money = (n) => '$' + (Math.round(Number(n || 0) * 100) / 100).toLocaleString('en-US');

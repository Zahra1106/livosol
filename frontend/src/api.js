import axios from 'axios';
import { io } from 'socket.io-client';

// Live par VITE_API_URL = Render ka link, local par khali (proxy chalta hai)
const BASE = import.meta.env.VITE_API_URL || '';

export const api = axios.create({ baseURL: BASE + '/api' });
api.interceptors.request.use((c) => {
  const t = localStorage.getItem('token');
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});
api.interceptors.response.use((r) => r, (e) => {
  if (e.response?.status === 401 && !e.config.url.includes('/auth/login')) { localStorage.removeItem('token'); location.href = '/login'; }
  return Promise.reject(e);
});
export const errMsg = (e) => e.response?.data?.message || e.message || 'Something went wrong';

// open a protected file (PDF/image) with the token — used for documents and invoices
export const fileUrl = (path, download = false) =>
  `${BASE}/api${path}?token=${localStorage.getItem('token')}${download ? '&download=1' : ''}`;

let socket;
export function getSocket() {
  if (!socket) socket = io(BASE || undefined, { auth: { token: localStorage.getItem('token') } });
  return socket;
}
export function closeSocket() { socket?.close(); socket = null; }
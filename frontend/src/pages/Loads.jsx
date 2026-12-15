import { useCallback, useEffect, useState } from 'react';
import { api, errMsg } from '../api';
import { useLive, fmtDate, money } from '../hooks';
import { useAuth } from '../auth.jsx';

const empty = { date: fmtDate(new Date()), truckerId: '', loadNumber: '', origin: '', destination: '', amount: '', percentage: '' };

export default function Loads() {
  const { user } = useAuth();
  const [loads, setLoads] = useState([]);
  const [truckers, setTruckers] = useState([]);
  const [filter, setFilter] = useState({ truckerId: '', from: '', to: '' });
  const [form, setForm] = useState(empty);
  const [err, setErr] = useState('');

  useEffect(() => { api.get('/truckers').then((r) => setTruckers(r.data)); }, []);
  const fetchLoads = useCallback(() => {
    const params = Object.fromEntries(Object.entries(filter).filter(([, v]) => v));
    api.get('/loads', { params }).then((r) => setLoads(r.data)).catch((e) => setErr(errMsg(e)));
  }, [filter]);
  useEffect(() => { fetchLoads(); }, [fetchLoads]);
  useLive('loads:changed', fetchLoads); // auto-sync from other users

  const onTrucker = (id) => {
    const t = truckers.find((x) => x._id === id);
    setForm({ ...form, truckerId: id, percentage: t ? t.dispatchPercentage : '' });
  };
  const fee = form.amount && form.percentage !== '' ? (Number(form.amount) * Number(form.percentage)) / 100 : 0;

  const add = async (e) => {
    e.preventDefault(); setErr('');
    try { await api.post('/loads', form); setForm({ ...empty, date: form.date, truckerId: form.truckerId, percentage: form.percentage }); fetchLoads(); }
    catch (x) { setErr(errMsg(x)); }
  };
  const patch = async (l, changes) => {
    try { await api.put(`/loads/${l._id}`, changes); fetchLoads(); } catch (x) { setErr(errMsg(x)); }
  };
  const del = async (l) => { if (confirm('Delete this load?')) { try { await api.delete(`/loads/${l._id}`); fetchLoads(); } catch (x) { setErr(errMsg(x)); } } };
  const total = loads.reduce((s, l) => s + l.fee, 0);

  return (
    <div>
      <h2>Loads</h2>
      <form className="card" onSubmit={add}>
        <h3>Add Load</h3>
        <div className="grid g4">
          <label>Date<input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          <label>Trucker<select required value={form.truckerId} onChange={(e) => onTrucker(e.target.value)}>
            <option value="">Select…</option>{truckers.map((t) => <option key={t._id} value={t._id}>{t.name} — {t.companyName}</option>)}</select></label>
          <label>Load Number<input required value={form.loadNumber} onChange={(e) => setForm({ ...form, loadNumber: e.target.value })} /></label>
          <label>Origin<input required placeholder="City, ST" value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} /></label>
          <label>Destination<input required placeholder="City, ST" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} /></label>
          <label>Load Amount ($)<input required type="number" step="0.01" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
          <label>Percentage (%)<input required type="number" step="0.01" min="0" max="100" value={form.percentage} onChange={(e) => setForm({ ...form, percentage: e.target.value })} /></label>
          <label>Fee (auto)<input disabled value={money(fee)} /></label>
        </div>
        <button>Add Load</button>
      </form>

      <div className="card">
        <div className="bar filters">
          <select value={filter.truckerId} onChange={(e) => setFilter({ ...filter, truckerId: e.target.value })}>
            <option value="">All truckers</option>{truckers.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</select>
          <label className="inline">From <input type="date" value={filter.from} onChange={(e) => setFilter({ ...filter, from: e.target.value })} /></label>
          <label className="inline">To <input type="date" value={filter.to} onChange={(e) => setFilter({ ...filter, to: e.target.value })} /></label>
          <button className="ghost" onClick={() => setFilter({ truckerId: '', from: '', to: '' })}>Clear</button>
          <strong className="right">{loads.length} loads · Fees {money(total)}</strong>
        </div>
        {err && <p className="err">{err}</p>}
        <div className="scroll"><table>
          <thead><tr><th>Date</th><th>Trucker</th><th>Load #</th><th>Lane</th><th>Amount</th><th>%</th><th>Fee</th><th>Dispatcher</th><th></th></tr></thead>
          <tbody>
            {loads.map((l) => (
              <tr key={l._id} className={l.invoice ? 'done' : ''}>
                <td><input type="date" className="cell" value={fmtDate(l.date)} onChange={(e) => e.target.value && patch(l, { date: e.target.value })} /></td>
                <td>{l.trucker?.name}</td><td>{l.loadNumber}</td><td>{l.origin} → {l.destination}</td>
                <td>{money(l.amount)}</td><td>{l.percentage}%</td><td>{money(l.fee)}</td><td>{l.dispatcher?.name}</td>
                <td>{l.invoice ? <span className="tag">Invoiced</span> : <a href="#" onClick={(e) => { e.preventDefault(); del(l); }}>Delete</a>}</td>
              </tr>))}
            {!loads.length && <tr><td colSpan="9" className="muted">No loads found</td></tr>}
          </tbody></table></div>
      </div>
    </div>
  );
}

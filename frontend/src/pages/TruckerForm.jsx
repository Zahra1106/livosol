import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errMsg } from '../api';
import { useAuth } from '../auth.jsx';

const SUGGESTED = ['MC Authority', 'DOT / USDOT', 'W-9', 'Insurance Certificate', 'Carrier Agreement'];

export default function TruckerForm() {
  const nav = useNavigate();
  const { user } = useAuth();
  const [f, setF] = useState({ name: '', companyName: '', phone: '', address: '', email: '', dispatchPercentage: 6 });
  const [files, setFiles] = useState(SUGGESTED.map((label) => ({ label, file: null })));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const setFile = (i, patch) => setFiles(files.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    const chosen = files.filter((x) => x.file);
    if (user.role === 'sales' && chosen.length < 5) return setErr('Please attach at least 5 documents');
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    chosen.forEach((x) => { fd.append('documents', x.file); fd.append('labels', x.label); });
    setBusy(true);
    try { await api.post('/truckers', fd); nav('/truckers'); } catch (x) { setErr(errMsg(x)); setBusy(false); }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h2>Add New Trucker</h2>
      <div className="grid">
        <label>Trucker Name<input required value={f.name} onChange={set('name')} /></label>
        <label>Company Name<input required value={f.companyName} onChange={set('companyName')} /></label>
        <label>Phone Number<input required value={f.phone} onChange={set('phone')} /></label>
        <label>Email Address<input required type="email" value={f.email} onChange={set('email')} /></label>
        <label className="wide">Physical Address<input required value={f.address} onChange={set('address')} /></label>
        <label>Dispatch Percentage (%)<input required type="number" step="0.01" min="0" max="100" value={f.dispatchPercentage} onChange={set('dispatchPercentage')} /></label>
      </div>
      <h3>Onboarding Documents <small>(min 5 — PDF, JPG, PNG)</small></h3>
      {files.map((x, i) => (
        <div className="docrow" key={i}>
          <input value={x.label} onChange={(e) => setFile(i, { label: e.target.value })} />
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(i, { file: e.target.files[0] })} />
        </div>
      ))}
      <button type="button" className="ghost" onClick={() => setFiles([...files, { label: 'Other', file: null }])}>+ Another document</button>
      {err && <p className="err">{err}</p>}
      <div className="bar"><button disabled={busy}>{busy ? 'Saving…' : 'Save Trucker'}</button></div>
    </form>
  );
}

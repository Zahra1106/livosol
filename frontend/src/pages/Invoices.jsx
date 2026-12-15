import { useCallback, useEffect, useState } from 'react';
import { api, errMsg, fileUrl } from '../api';
import { fmtDate, money, useLive } from '../hooks';

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export default function Invoices() {
  const [tab, setTab] = useState('create');
  return (
    <div>
      <div className="bar"><h2>Invoices</h2>
        <button className={tab === 'create' ? '' : 'ghost'} onClick={() => setTab('create')}>Create Invoice</button>
        <button className={tab === 'history' ? '' : 'ghost'} onClick={() => setTab('history')}>History</button></div>
      {tab === 'create' ? <Create done={() => setTab('history')} /> : <History />}
    </div>
  );
}

function Create({ done }) {
  const [truckers, setTruckers] = useState([]);
  const [truckerId, setTruckerId] = useState('');
  const [loads, setLoads] = useState([]);
  const [sel, setSel] = useState({});
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [draft, setDraft] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/truckers').then((r) => setTruckers(r.data)); }, []);
  const fetchLoads = useCallback(() => {
    if (!truckerId) return setLoads([]);
    api.get('/loads', { params: { truckerId, invoiced: 'false', ...(from && { from }), ...(to && { to }) } }).then((r) => setLoads(r.data));
  }, [truckerId, from, to]);
  useEffect(() => { fetchLoads(); setSel({}); setDraft(null); }, [fetchLoads]);
  useLive('loads:changed', fetchLoads);

  const ids = Object.keys(sel).filter((k) => sel[k]);
  const toggleAll = (v) => setSel(Object.fromEntries(loads.map((l) => [l._id, v])));

  const makeDraft = async () => {
    setErr('');
    try { const { data } = await api.get('/invoices/draft', { params: { truckerId, loadIds: ids.join(',') } }); setDraft(data); }
    catch (e) { setErr(errMsg(e)); }
  };

  // recalc helpers — admin can still override any number manually
  const recalc = (d) => {
    const subtotal = r2(d.lines.reduce((s, l) => s + Number(l.fee || 0), 0));
    return { ...d, subtotal, dispatchDue: subtotal, total: subtotal };
  };
  const setLine = (i, k, v) => {
    const lines = draft.lines.map((l, j) => {
      if (j !== i) return l;
      const n = { ...l, [k]: v };
      if (k === 'amount' || k === 'percentage') n.fee = r2((Number(n.amount) * Number(n.percentage)) / 100);
      return n;
    });
    setDraft(recalc({ ...draft, lines }));
  };
  const removeLine = (i) => setDraft(recalc({ ...draft, lines: draft.lines.filter((_, j) => j !== i) }));
  const setD = (k) => (e) => setDraft({ ...draft, [k]: e.target.value });

  const generate = async () => {
    setBusy(true); setErr('');
    try {
      const { data } = await api.post('/invoices', draft);
      window.open(fileUrl(`/invoices/${data._id}/pdf`), '_blank');
      done();
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div>
      <div className="card">
        <h3>1. Select trucker & loads</h3>
        <div className="bar filters">
          <select value={truckerId} onChange={(e) => setTruckerId(e.target.value)}>
            <option value="">Select trucker…</option>{truckers.map((t) => <option key={t._id} value={t._id}>{t.name} — {t.companyName}</option>)}</select>
          <label className="inline">From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="inline">To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        {truckerId && <div className="scroll"><table>
          <thead><tr><th><input type="checkbox" onChange={(e) => toggleAll(e.target.checked)} /></th><th>Date</th><th>Load #</th><th>Lane</th><th>Amount</th><th>%</th><th>Fee</th></tr></thead>
          <tbody>{loads.map((l) => (
            <tr key={l._id}><td><input type="checkbox" checked={!!sel[l._id]} onChange={(e) => setSel({ ...sel, [l._id]: e.target.checked })} /></td>
              <td>{fmtDate(l.date)}</td><td>{l.loadNumber}</td><td>{l.origin} → {l.destination}</td><td>{money(l.amount)}</td><td>{l.percentage}%</td><td>{money(l.fee)}</td></tr>))}
            {!loads.length && <tr><td colSpan="7" className="muted">No un-invoiced loads</td></tr>}</tbody></table></div>}
        <button disabled={!ids.length} onClick={makeDraft}>Prepare invoice ({ids.length} loads)</button>
      </div>

      {draft && (
        <div className="card">
          <h3>2. Review & edit <small>({Math.ceil(draft.lines.length / 4)} page PDF — 4 loads per page)</small></h3>
          <div className="grid g4">
            <label>Invoice Number<input value={draft.invoiceNumber} onChange={setD('invoiceNumber')} /></label>
            <label>Issue Date<input type="date" value={draft.issueDate} onChange={setD('issueDate')} /></label>
            <label>Due Date<input type="date" value={draft.dueDate} onChange={setD('dueDate')} /></label>
            <label>Trucker Name<input value={draft.truckerName} onChange={setD('truckerName')} /></label>
            <label>Company<input value={draft.companyName} onChange={setD('companyName')} /></label>
            <label className="wide">Address<input value={draft.address} onChange={setD('address')} /></label>
            <label>Phone<input value={draft.phone} onChange={setD('phone')} /></label>
          </div>
          <div className="scroll"><table>
            <thead><tr><th>Load #</th><th>Origin</th><th>Destination</th><th>Amount</th><th>%</th><th>Fee</th><th></th></tr></thead>
            <tbody>{draft.lines.map((l, i) => (
              <tr key={i}>
                {['loadNumber', 'origin', 'destination', 'amount', 'percentage', 'fee'].map((k) => (
                  <td key={k}><input className="cell" value={l[k]} type={['amount', 'percentage', 'fee'].includes(k) ? 'number' : 'text'} step="0.01" onChange={(e) => setLine(i, k, e.target.value)} /></td>))}
                <td><a href="#" onClick={(e) => { e.preventDefault(); removeLine(i); }}>Remove</a></td></tr>))}</tbody></table></div>
          <div className="grid g4">
            <label>Subtotal<input type="number" step="0.01" value={draft.subtotal} onChange={setD('subtotal')} /></label>
            <label>Dispatch Due<input type="number" step="0.01" value={draft.dispatchDue} onChange={setD('dispatchDue')} /></label>
            <label>Total Due<input type="number" step="0.01" value={draft.total} onChange={setD('total')} /></label>
            <label className="inline"><input type="checkbox" checked={!!draft.showSummary} onChange={(e) => setDraft({ ...draft, showSummary: e.target.checked })} /> Print Subtotal & Dispatch Due on PDF</label>
          </div>
          {err && <p className="err">{err}</p>}
          <button disabled={busy || !draft.lines.length} onClick={generate}>{busy ? 'Generating…' : 'Generate PDF'}</button>
        </div>
      )}
      {!draft && err && <p className="err">{err}</p>}
    </div>
  );
}

function History() {
  const [list, setList] = useState([]);
  const [search, setSearch] = useState('');
  useEffect(() => { api.get('/invoices', { params: { search } }).then((r) => setList(r.data)); }, [search]);
  return (
    <div className="card">
      <div className="bar"><input placeholder="Search invoice # or trucker" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <div className="scroll"><table>
        <thead><tr><th>Invoice #</th><th>Trucker</th><th>Company</th><th>Issued</th><th>Due</th><th>Pages</th><th>Total</th><th></th></tr></thead>
        <tbody>{list.map((i) => (
          <tr key={i._id}><td>{i.invoiceNumber}</td><td>{i.truckerName}</td><td>{i.companyName}</td><td>{fmtDate(i.issueDate)}</td><td>{fmtDate(i.dueDate)}</td><td>{i.pages}</td><td>{money(i.total)}</td>
            <td className="actions"><a href={fileUrl(`/invoices/${i._id}/pdf`)} target="_blank" rel="noreferrer">View</a><a href={fileUrl(`/invoices/${i._id}/pdf`, true)}>Download</a></td></tr>))}
          {!list.length && <tr><td colSpan="8" className="muted">No invoices yet</td></tr>}</tbody></table></div>
    </div>
  );
}

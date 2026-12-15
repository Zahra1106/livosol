import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, errMsg, fileUrl } from '../api';
import { useAuth } from '../auth.jsx';

export default function TruckerDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [t, setT] = useState(null);
  const [msg, setMsg] = useState('');
  const [edit, setEdit] = useState(null);
  const load = () => api.get(`/truckers/${id}`).then((r) => setT(r.data)).catch((e) => setMsg(errMsg(e)));
  useEffect(() => { load(); }, [id]);

  const upload = async (e) => {
    const fd = new FormData();
    [...e.target.files].forEach((f) => { fd.append('documents', f); fd.append('labels', user.role === 'dispatcher' ? 'Dispatcher upload' : 'Document'); });
    try { await api.post(`/truckers/${id}/documents`, fd); e.target.value = ''; load(); } catch (x) { setMsg(errMsg(x)); }
  };
  const del = async (d) => { if (confirm('Delete this document?')) { await api.delete(`/truckers/${id}/documents/${d._id}`); load(); } };
  const save = async () => { try { await api.put(`/truckers/${id}`, edit); setEdit(null); load(); } catch (x) { setMsg(errMsg(x)); } };

  if (!t) return <p>{msg || 'Loading…'}</p>;
  const canEdit = user.role !== 'dispatcher';
  const v = edit || t;
  const fields = [['name', 'Trucker Name'], ['companyName', 'Company'], ['phone', 'Phone'], ['email', 'Email'], ['address', 'Address'], ['dispatchPercentage', 'Dispatch %']];

  return (
    <div>
      <div className="card">
        <div className="bar"><h2>{t.name}</h2>
          {canEdit && (edit ? <><button onClick={save}>Save</button><button className="ghost" onClick={() => setEdit(null)}>Cancel</button></>
            : <button className="ghost" onClick={() => setEdit({ ...t })}>Edit</button>)}</div>
        {msg && <p className="err">{msg}</p>}
        <div className="grid">
          {fields.map(([k, l]) => (
            <label key={k} className={k === 'address' ? 'wide' : ''}>{l}
              <input disabled={!edit} value={v[k] ?? ''} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></label>
          ))}
          <label>Assigned Dispatcher<input disabled value={t.dispatcher?.name || 'Not assigned'} /></label>
        </div>
      </div>
      <div className="card">
        <div className="bar"><h3>Documents ({t.documents.length})</h3>
          <label className="btn">+ Upload<input hidden type="file" multiple accept=".pdf,.jpg,.jpeg,.png" onChange={upload} /></label></div>
        <div className="scroll"><table>
          <thead><tr><th>Type</th><th>File</th><th>By</th><th>Date</th><th></th></tr></thead>
          <tbody>{t.documents.map((d) => (
            <tr key={d._id}><td>{d.label}</td><td>{d.originalName}</td><td>{d.uploadedByRole}</td><td>{new Date(d.createdAt).toLocaleDateString()}</td>
              <td className="actions">
                <a href={fileUrl(`/truckers/${id}/documents/${d._id}`)} target="_blank" rel="noreferrer">View</a>
                <a href={fileUrl(`/truckers/${id}/documents/${d._id}`, true)}>Download</a>
                {user.role === 'admin' && <a href="#" onClick={(e) => { e.preventDefault(); del(d); }}>Delete</a>}
              </td></tr>))}
          </tbody></table></div>
      </div>
    </div>
  );
}

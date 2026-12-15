import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errMsg } from '../api';
import { useLive } from '../hooks';
import { useAuth } from '../auth.jsx';

export default function Truckers({ mine }) {
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [dispatchers, setDispatchers] = useState([]);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => api.get('/truckers', { params: { search } }).then((r) => setList(r.data)).catch((e) => setMsg(errMsg(e))), [search]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (user.role === 'admin') api.get('/users', { params: { role: 'dispatcher' } }).then((r) => setDispatchers(r.data)); }, [user.role]);
  useLive('truckers:changed', load);

  const assign = async (id, dispatcherId) => {
    try { await api.put(`/truckers/${id}/assign`, { dispatcherId }); load(); } catch (e) { setMsg(errMsg(e)); }
  };
  const canAdd = user.role !== 'dispatcher';

  return (
    <div>
      <div className="bar">
        <h2>{user.role === 'sales' ? 'My Onboarded Truckers' : user.role === 'dispatcher' ? 'My Truckers' : 'All Truckers'}</h2>
        <input placeholder="Search name / company" value={search} onChange={(e) => setSearch(e.target.value)} />
        {canAdd && <Link className="btn" to="/truckers/new">+ Add Trucker</Link>}
      </div>
      {msg && <p className="err">{msg}</p>}
      <div className="scroll"><table>
        <thead><tr><th>Name</th><th>Company</th><th>Phone</th><th>Dispatch %</th><th>Docs</th><th>Dispatcher</th><th></th></tr></thead>
        <tbody>
          {list.map((t) => (
            <tr key={t._id}>
              <td>{t.name}</td><td>{t.companyName}</td><td>{t.phone}</td><td>{t.dispatchPercentage}%</td><td>{t.documentCount}</td>
              <td>
                {user.role === 'admin' ? (
                  <select value={t.dispatcher?._id || ''} onChange={(e) => assign(t._id, e.target.value)}>
                    <option value="">— Unassigned —</option>
                    {dispatchers.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                  </select>
                ) : (t.dispatcher?.name || <em>Not assigned</em>)}
              </td>
              <td><Link to={`/truckers/${t._id}`}>Open</Link></td>
            </tr>
          ))}
          {!list.length && <tr><td colSpan="7" className="muted">No truckers yet</td></tr>}
        </tbody>
      </table></div>
    </div>
  );
}

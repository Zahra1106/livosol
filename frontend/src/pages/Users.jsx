import { useEffect, useState } from 'react';
import { api, errMsg } from '../api';

export default function Users() {
  const [list, setList] = useState([]);
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'dispatcher' });
  const [msg, setMsg] = useState('');
  const load = () => api.get('/users').then((r) => setList(r.data));
  useEffect(() => { load(); }, []);
  const add = async (e) => {
    e.preventDefault(); setMsg('');
    try { await api.post('/users', f); setF({ name: '', email: '', password: '', role: 'dispatcher' }); load(); } catch (x) { setMsg(errMsg(x)); }
  };
  const toggle = async (u) => { await api.put(`/users/${u._id}`, { active: !u.active }); load(); };
  const reset = async (u) => {
    const password = prompt(`New password for ${u.name} (min 8 chars)`);
    if (password) { try { await api.put(`/users/${u._id}`, { password }); setMsg('Password updated'); } catch (x) { setMsg(errMsg(x)); } }
  };
  return (
    <div>
      <h2>Users</h2>
      <form className="card" onSubmit={add}>
        <div className="grid g4">
          <label>Name<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>Email<input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label>Password<input required minLength="8" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
          <label>Role<select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="dispatcher">Dispatcher</option><option value="sales">Sales</option><option value="admin">Admin</option></select></label>
        </div>
        {msg && <p className="err">{msg}</p>}
        <button>Add User</button>
      </form>
      <div className="card scroll"><table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
        <tbody>{list.map((u) => (
          <tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.active ? 'Active' : 'Disabled'}</td>
            <td className="actions"><a href="#" onClick={(e) => { e.preventDefault(); reset(u); }}>Reset password</a>
              <a href="#" onClick={(e) => { e.preventDefault(); toggle(u); }}>{u.active ? 'Disable' : 'Enable'}</a></td></tr>))}</tbody></table></div>
    </div>
  );
}

import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const links = {
    admin: [['/truckers', 'Truckers'], ['/loads', 'Loads'], ['/invoices', 'Invoices'], ['/users', 'Users']],
    sales: [['/truckers', 'My Truckers']],
    dispatcher: [['/loads', 'Loads'], ['/truckers', 'My Truckers']],
  }[user.role];
  return (
    <div className="shell">
      <header className="top">
        <div className="brand">Livo<span>Sol</span> ERP</div>
        <nav>{links.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}</nav>
        <div className="who">{user.name} <small>({user.role})</small> <button className="ghost" onClick={logout}>Logout</button></div>
      </header>
      <main><Outlet /></main>
    </div>
  );
}

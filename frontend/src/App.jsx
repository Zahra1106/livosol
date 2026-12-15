import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Truckers from './pages/Truckers.jsx';
import TruckerForm from './pages/TruckerForm.jsx';
import TruckerDetail from './pages/TruckerDetail.jsx';
import Loads from './pages/Loads.jsx';
import Invoices from './pages/Invoices.jsx';
import Users from './pages/Users.jsx';

const home = { admin: '/truckers', sales: '/truckers', dispatcher: '/loads' };

function Guard({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={home[user.role]} replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={home[user.role]} replace /> : <Login />} />
      <Route element={<Guard><Layout /></Guard>}>
        <Route path="/truckers" element={<Guard><Truckers /></Guard>} />
        <Route path="/truckers/new" element={<Guard roles={['admin', 'sales']}><TruckerForm /></Guard>} />
        <Route path="/truckers/:id" element={<Guard><TruckerDetail /></Guard>} />
        <Route path="/loads" element={<Guard roles={['admin', 'dispatcher']}><Loads /></Guard>} />
        <Route path="/invoices" element={<Guard roles={['admin']}><Invoices /></Guard>} />
        <Route path="/users" element={<Guard roles={['admin']}><Users /></Guard>} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

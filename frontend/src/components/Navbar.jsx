import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <span className="navbar-brand">
          <span className="navbar-logo" aria-hidden="true">◆</span> Expense Tracker
        </span>
        <div className="navbar-user">
          {user?.role === 'admin' && (
            <Link className="navbar-admin" to="/admin">
              Admin Panel
            </Link>
          )}
          {user && (
            <span className="navbar-email" title={user.email}>
              {user.email}
            </span>
          )}
          <button type="button" className="btn btn-ghost" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}

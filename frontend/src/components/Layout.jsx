import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  ArrowDownUp,
  History,
  Users,
  Bell,
  UserCircle,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const PAGE_TITLES = {
  '/': 'Financial Dashboard',
  '/accounts': 'Bank Accounts',
  '/transfer': 'Fund Transfer',
  '/deposit-withdraw': 'Deposit & Withdrawal',
  '/transactions': 'Transaction History',
  '/beneficiaries': 'Beneficiary Management',
  '/notifications': 'Notifications',
  '/profile': 'Customer Profile',
  '/admin': 'Admin Dashboard & Reports',
};

export default function Layout({ children }) {
  const { user, isAdmin, unreadCount, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const title = PAGE_TITLES[location.pathname] || 'FinVault Banking';
  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/accounts', label: 'Accounts', icon: Wallet },
    { to: '/transfer', label: 'Transfer Funds', icon: ArrowLeftRight },
    { to: '/deposit-withdraw', label: 'Deposit / Withdraw', icon: ArrowDownUp },
    { to: '/transactions', label: 'Transactions', icon: History },
    { to: '/beneficiaries', label: 'Beneficiaries', icon: Users },
  ];

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="app-shell">
      <div className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`} onClick={closeSidebar} />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">F</div>
          <div>
            <div className="brand-title">FinVault</div>
            <div className="brand-sub">Digital Banking</div>
          </div>
          <button
            className="mobile-menu-btn icon-btn"
            style={{ marginLeft: 'auto', background: 'transparent', borderColor: 'rgba(255,255,255,0.15)', color: '#fff' }}
            onClick={closeSidebar}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Banking</div>
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={closeSidebar}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}

          <div className="nav-section-label">Account</div>
          <NavLink to="/notifications" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeSidebar}>
            <Bell size={18} />
            <span>Notifications</span>
            {unreadCount > 0 && <span className="nav-badge">{unreadCount}</span>}
          </NavLink>
          <NavLink to="/profile" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeSidebar}>
            <UserCircle size={18} />
            <span>Profile & KYC</span>
          </NavLink>

          {isAdmin && (
            <>
              <div className="nav-section-label">Administration</div>
              <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeSidebar}>
                <ShieldCheck size={18} />
                <span>Admin & Reports</span>
              </NavLink>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="avatar">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: '#fff', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.fullName}
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>{user?.role}</div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="nav-link"
            style={{ width: '100%', background: 'transparent', border: 'none', color: '#fca5a5' }}
          >
            <LogOut size={17} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <h1 className="page-title">{title}</h1>
          </div>

          <div className="topbar-right">
            <span className="badge badge-success">
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#059669' }} />
              Gateway • JWT
            </span>
            <button className="icon-btn" onClick={() => navigate('/notifications')} title="Notifications">
              <Bell size={18} />
              {unreadCount > 0 && <span className="icon-dot" />}
            </button>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}

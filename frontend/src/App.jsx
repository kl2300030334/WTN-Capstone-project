import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import AccountsPage from './pages/AccountsPage';
import TransferPage from './pages/TransferPage';
import DepositWithdrawPage from './pages/DepositWithdrawPage';
import TransactionsPage from './pages/TransactionsPage';
import BeneficiariesPage from './pages/BeneficiariesPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import AdminDashboardPage from './pages/AdminDashboardPage';

function WithLayout({ children, adminOnly = false }) {
  return (
    <ProtectedRoute adminOnly={adminOnly}>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route path="/" element={<WithLayout><DashboardPage /></WithLayout>} />
      <Route path="/accounts" element={<WithLayout><AccountsPage /></WithLayout>} />
      <Route path="/transfer" element={<WithLayout><TransferPage /></WithLayout>} />
      <Route path="/deposit-withdraw" element={<WithLayout><DepositWithdrawPage /></WithLayout>} />
      <Route path="/transactions" element={<WithLayout><TransactionsPage /></WithLayout>} />
      <Route path="/beneficiaries" element={<WithLayout><BeneficiariesPage /></WithLayout>} />
      <Route path="/notifications" element={<WithLayout><NotificationsPage /></WithLayout>} />
      <Route path="/profile" element={<WithLayout><ProfilePage /></WithLayout>} />
      <Route path="/admin" element={<WithLayout adminOnly><AdminDashboardPage /></WithLayout>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

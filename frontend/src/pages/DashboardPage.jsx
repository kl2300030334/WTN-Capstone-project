import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  Plus,
  Users,
  AlertCircle,
  Wallet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { AccountAPI, TransactionAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatDateTime, formatShortDate, getErrorMessage } from '../utils/format';

export default function DashboardPage() {
  const { user, refreshUnread } = useAuth();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [hideBalance, setHideBalance] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [acctRes, txnRes] = await Promise.all([
          AccountAPI.list(),
          TransactionAPI.list(),
        ]);
        if (active) {
          setAccounts(acctRes.data || []);
          setTransactions(txnRes.data || []);
          refreshUnread();
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [refreshUnread]);

  const totalBalance = useMemo(
    () => accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [accounts]
  );

  const totalCredits = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'DEPOSIT' || t.type === 'TRANSFER_CREDIT')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0),
    [transactions]
  );

  const totalDebits = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'WITHDRAWAL' || t.type === 'TRANSFER_DEBIT')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0),
    [transactions]
  );

  const chartData = useMemo(() => {
    const map = new Map();
    [...transactions].reverse().forEach((t) => {
      const label = formatShortDate(t.createdAt);
      const curr = map.get(label) || { date: label, credits: 0, debits: 0 };
      if (t.type === 'DEPOSIT' || t.type === 'TRANSFER_CREDIT') {
        curr.credits += Number(t.amount || 0);
      } else {
        curr.debits += Number(t.amount || 0);
      }
      map.set(label, curr);
    });
    return Array.from(map.values()).slice(-7);
  }, [transactions]);

  const mask = (amt) => (hideBalance ? '₹ ••••••' : formatINR(amt));

  if (loading) {
    return (
      <div style={{ padding: 60 }}>
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {error && (
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Hero Portfolio Banner */}
      <div className="hero-balance">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 20, position: 'relative', zIndex: 1 }}>
          <div>
            <div style={{ fontSize: 13, opacity: 0.78, marginBottom: 6 }}>
              Good day, {user?.fullName?.split(' ')[0]} — Total Portfolio Balance
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="tabular" style={{ fontSize: 38, fontWeight: 800, letterSpacing: '-0.03em' }}>
                {mask(totalBalance)}
              </span>
              <button
                onClick={() => setHideBalance((h) => !h)}
                style={{ background: 'rgba(255,255,255,0.12)', border: 'none', color: '#fff', borderRadius: 8, width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                title={hideBalance ? 'Show balance' : 'Hide balance'}
              >
                {hideBalance ? <Eye size={17} /> : <EyeOff size={17} />}
              </button>
            </div>
            <div style={{ fontSize: 12.5, opacity: 0.72, marginTop: 8 }}>
              Across {accounts.length} active bank {accounts.length === 1 ? 'account' : 'accounts'} • INR
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button className="btn btn-glass" onClick={() => navigate('/transfer')}>
              <ArrowLeftRight size={16} /> Transfer Funds
            </button>
            <button className="btn btn-glass" onClick={() => navigate('/deposit-withdraw')}>
              <ArrowDownLeft size={16} /> Deposit
            </button>
            <button className="btn btn-glass" onClick={() => navigate('/accounts')}>
              <Plus size={16} /> New Account
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-4">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Active Accounts</span>
            <div className="stat-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}><Wallet size={17} /></div>
          </div>
          <div className="stat-value tabular">{accounts.filter((a) => a.status === 'ACTIVE').length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Inflows</span>
            <div className="stat-icon" style={{ background: '#ecfdf5', color: '#059669' }}><ArrowDownLeft size={17} /></div>
          </div>
          <div className="stat-value tabular" style={{ color: 'var(--success)' }}>{mask(totalCredits)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Outflows</span>
            <div className="stat-icon" style={{ background: '#fef2f2', color: '#dc2626' }}><ArrowUpRight size={17} /></div>
          </div>
          <div className="stat-value tabular" style={{ color: 'var(--danger)' }}>{mask(totalDebits)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Transactions</span>
            <div className="stat-icon" style={{ background: '#fffbeb', color: '#d97706' }}><ArrowLeftRight size={17} /></div>
          </div>
          <div className="stat-value tabular">{transactions.length}</div>
        </div>
      </div>

      {/* Cashflow + Quick Accounts */}
      <div className="grid grid-dash">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Cashflow Activity</h2>
              <p className="card-subtitle">Credits vs. debits across your accounts</p>
            </div>
          </div>
          {chartData.length === 0 ? (
            <div className="empty-state">Make a deposit or transfer to see cashflow analytics.</div>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="creditsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="debitsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.24} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v) => formatINR(v)} />
                  <Area type="monotone" dataKey="credits" name="Credits" stroke="#059669" strokeWidth={2.5} fill="url(#creditsGrad)" />
                  <Area type="monotone" dataKey="debits" name="Debits" stroke="#4f46e5" strokeWidth={2.5} fill="url(#debitsGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">My Accounts</h2>
              <p className="card-subtitle">Quick balance overview</p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/accounts')}>View All</button>
          </div>
          {accounts.length === 0 ? (
            <div className="empty-state">
              <p>No accounts yet.</p>
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/accounts')}>Open Account</button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {accounts.slice(0, 4).map((acct) => (
                <div
                  key={acct.id}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 12, background: 'var(--surface-muted)', border: '1px solid var(--border)' }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>{acct.accountType.replace('_', ' ')}</div>
                    <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{acct.accountNumber}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="tabular" style={{ fontWeight: 700 }}>{mask(acct.balance)}</div>
                    <span className={`badge ${acct.status === 'ACTIVE' ? 'badge-success' : 'badge-danger'}`} style={{ marginTop: 3 }}>
                      {acct.status}
                    </span>
                  </div>
                </div>
              ))}
              <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => navigate('/beneficiaries')}>
                <Users size={15} /> Manage Beneficiaries
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent Transactions</h2>
            <p className="card-subtitle">Latest activity across all accounts</p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/transactions')}>Full History</button>
        </div>

        {transactions.length === 0 ? (
          <div className="empty-state">No transactions recorded yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 6).map((t) => {
                  const isCredit = t.type === 'DEPOSIT' || t.type === 'TRANSFER_CREDIT';
                  return (
                    <tr key={t.id}>
                      <td className="mono" style={{ fontSize: 12.5, fontWeight: 600 }}>{t.referenceNumber}</td>
                      <td className="mono" style={{ fontSize: 12.5 }}>{t.accountNumber}</td>
                      <td>
                        <span className={`badge ${isCredit ? 'badge-success' : 'badge-primary'}`}>
                          {t.type.replace('_', ' ')}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>{t.description || '—'}</td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>{formatDateTime(t.createdAt)}</td>
                      <td className="tabular" style={{ textAlign: 'right', fontWeight: 700, color: isCredit ? 'var(--success)' : 'var(--danger)' }}>
                        {isCredit ? '+' : '-'}{formatINR(t.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  Users,
  Wallet,
  IndianRupee,
  ArrowLeftRight,
  Download,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
} from 'recharts';
import { AdminAPI } from '../api/client';
import { formatINR, formatDateTime, formatShortDate, exportToCsv, getErrorMessage } from '../utils/format';

export default function AdminDashboardPage() {
  const [tab, setTab] = useState('CUSTOMERS');
  const [customers, setCustomers] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [custStats, setCustStats] = useState({});
  const [acctStats, setAcctStats] = useState({});
  const [report, setReport] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [cRes, csRes, aRes, asRes, tRes, rRes] = await Promise.all([
        AdminAPI.customers(),
        AdminAPI.customerStats(),
        AdminAPI.accounts(),
        AdminAPI.accountStats(),
        AdminAPI.transactions(),
        AdminAPI.reportSummary(),
      ]);
      setCustomers(cRes.data || []);
      setCustStats(csRes.data || {});
      setAccounts(aRes.data || []);
      setAcctStats(asRes.data || {});
      setTransactions(tRes.data || []);
      setReport(rRes.data || {});
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleKyc = async (id, kycStatus) => {
    try {
      await AdminAPI.updateKyc(id, kycStatus);
      loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleAccountStatus = async (id, status) => {
    try {
      await AdminAPI.updateAccountStatus(id, status);
      loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const volumeData = Object.entries(report.volumeByType || {}).map(([name, value]) => ({
    name,
    volume: Number(value || 0),
  }));

  const dailyData = (report.dailyActivity || []).map((d) => ({
    date: formatShortDate(d.date),
    volume: Number(d.volume || 0),
    count: Number(d.count || 0),
  }));

  const handleExportReport = () => {
    exportToCsv(
      'finvault-admin-transactions-report.csv',
      transactions.map((t) => ({
        Reference: t.referenceNumber,
        UserId: t.userId,
        Account: t.accountNumber,
        Type: t.type,
        Amount: t.amount,
        Status: t.status,
        Description: t.description ?? '',
        Date: t.createdAt,
      }))
    );
  };

  if (loading) {
    return <div style={{ padding: 60 }}><div className="spinner" /></div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {error && (
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          <AlertCircle size={17} /><span>{error}</span>
        </div>
      )}

      {/* Admin KPI Strip */}
      <div className="grid grid-4">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Customers</span>
            <div className="stat-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}><Users size={17} /></div>
          </div>
          <div className="stat-value tabular">{custStats.totalCustomers ?? customers.length}</div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {custStats.verifiedKyc ?? 0} verified • {custStats.pendingKyc ?? 0} pending
          </span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Bank Accounts</span>
            <div className="stat-icon" style={{ background: '#ecfdf5', color: '#059669' }}><Wallet size={17} /></div>
          </div>
          <div className="stat-value tabular">{acctStats.totalAccounts ?? accounts.length}</div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {acctStats.activeAccounts ?? 0} active • {acctStats.frozenAccounts ?? 0} frozen
          </span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Deposits (AUM)</span>
            <div className="stat-icon" style={{ background: '#fffbeb', color: '#d97706' }}><IndianRupee size={17} /></div>
          </div>
          <div className="stat-value tabular">{formatINR(acctStats.totalDeposits)}</div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Across all customer accounts</span>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Transfer Volume</span>
            <div className="stat-icon" style={{ background: '#fef2f2', color: '#dc2626' }}><ArrowLeftRight size={17} /></div>
          </div>
          <div className="stat-value tabular">{formatINR(report.totalTransferVolume)}</div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {report.totalTransactions ?? 0} total transactions
          </span>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Volume by Operation Type</h2>
              <p className="card-subtitle">Deposits, withdrawals & fund transfers</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={volumeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Bar dataKey="volume" fill="#4f46e5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">7-Day Transaction Activity</h2>
              <p className="card-subtitle">Daily settlement volume (INR)</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <AreaChart data={dailyData}>
                <defs>
                  <linearGradient id="adminArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Area type="monotone" dataKey="volume" stroke="#059669" strokeWidth={2.5} fill="url(#adminArea)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Management Tables */}
      <div className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <div className="tabs">
            <button className={`tab-btn ${tab === 'CUSTOMERS' ? 'active' : ''}`} onClick={() => setTab('CUSTOMERS')}>
              Customers ({customers.length})
            </button>
            <button className={`tab-btn ${tab === 'ACCOUNTS' ? 'active' : ''}`} onClick={() => setTab('ACCOUNTS')}>
              Accounts ({accounts.length})
            </button>
            <button className={`tab-btn ${tab === 'TRANSACTIONS' ? 'active' : ''}`} onClick={() => setTab('TRANSACTIONS')}>
              Transactions ({transactions.length})
            </button>
          </div>

          <button className="btn btn-primary btn-sm" onClick={handleExportReport} disabled={transactions.length === 0}>
            <Download size={15} /> Export Report CSV
          </button>
        </div>

        {tab === 'CUSTOMERS' && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>City</th>
                  <th>PAN</th>
                  <th>KYC Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 600 }}>{c.fullName}</td>
                    <td>{c.email}</td>
                    <td>{c.phone || '—'}</td>
                    <td>{c.city || '—'}</td>
                    <td className="mono">{c.panNumber || '—'}</td>
                    <td>
                      <span className={`badge ${c.kycStatus === 'VERIFIED' ? 'badge-success' : c.kycStatus === 'REJECTED' ? 'badge-danger' : 'badge-warning'}`}>
                        {c.kycStatus}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        {c.kycStatus !== 'VERIFIED' && (
                          <button className="btn btn-success btn-sm" onClick={() => handleKyc(c.id, 'VERIFIED')}>Verify</button>
                        )}
                        {c.kycStatus !== 'REJECTED' && (
                          <button className="btn btn-danger btn-sm" onClick={() => handleKyc(c.id, 'REJECTED')}>Reject</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'ACCOUNTS' && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Account No.</th>
                  <th>Holder</th>
                  <th>Type</th>
                  <th>Branch</th>
                  <th style={{ textAlign: 'right' }}>Balance</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.id}>
                    <td className="mono" style={{ fontWeight: 700 }}>{a.accountNumber}</td>
                    <td>{a.holderName}</td>
                    <td><span className="badge badge-primary">{a.accountType.replace('_', ' ')}</span></td>
                    <td>{a.branchName}</td>
                    <td className="tabular" style={{ textAlign: 'right', fontWeight: 700 }}>{formatINR(a.balance)}</td>
                    <td>
                      <span className={`badge ${a.status === 'ACTIVE' ? 'badge-success' : 'badge-warning'}`}>{a.status}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {a.status === 'ACTIVE' ? (
                        <button className="btn btn-danger btn-sm" onClick={() => handleAccountStatus(a.id, 'FROZEN')}>Freeze</button>
                      ) : (
                        <button className="btn btn-success btn-sm" onClick={() => handleAccountStatus(a.id, 'ACTIVE')}>Activate</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'TRANSACTIONS' && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="mono" style={{ fontWeight: 700, fontSize: 12 }}>{t.referenceNumber}</td>
                    <td className="mono" style={{ fontSize: 12 }}>{t.accountNumber}</td>
                    <td><span className="badge badge-primary">{t.type.replace('_', ' ')}</span></td>
                    <td>{t.description || '—'}</td>
                    <td><span className={`badge ${t.status === 'SUCCESS' ? 'badge-success' : 'badge-danger'}`}>{t.status}</span></td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDateTime(t.createdAt)}</td>
                    <td className="tabular" style={{ textAlign: 'right', fontWeight: 700 }}>{formatINR(t.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

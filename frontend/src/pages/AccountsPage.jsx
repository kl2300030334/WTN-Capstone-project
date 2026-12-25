import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Copy,
  Check,
  RefreshCw,
  ArrowLeftRight,
  AlertCircle,
  X,
  Building2,
} from 'lucide-react';
import { AccountAPI } from '../api/client';
import { formatINR, formatDateTime, getErrorMessage } from '../utils/format';

export default function AccountsPage() {
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedNo, setCopiedNo] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [balMsg, setBalMsg] = useState('');
  const [form, setForm] = useState({
    accountType: 'SAVINGS',
    initialDeposit: '10000',
    branchName: 'Mumbai Main Branch',
  });

  const loadAccounts = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await AccountAPI.list();
      setAccounts(data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const handleCopy = (val) => {
    navigator.clipboard.writeText(val);
    setCopiedNo(val);
    setTimeout(() => setCopiedNo(''), 1500);
  };

  const handleCheckBalance = async (acctNo) => {
    setBalMsg('');
    try {
      const { data } = await AccountAPI.getBalance(acctNo);
      setBalMsg(`Live balance for ${data.accountNumber}: ${formatINR(data.balance)} (${data.status})`);
      setAccounts((prev) =>
        prev.map((a) => (a.accountNumber === acctNo ? { ...a, balance: data.balance, status: data.status } : a))
      );
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      await AccountAPI.create({
        accountType: form.accountType,
        initialDeposit: Number(form.initialDeposit || 0),
        branchName: form.branchName,
      });
      setShowCreate(false);
      setForm({ accountType: 'SAVINGS', initialDeposit: '10000', branchName: 'Mumbai Main Branch' });
      loadAccounts();
    } catch (err) {
      setCreateError(getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Create and manage your Savings, Current, and Fixed Deposit accounts.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={16} /> Open New Account
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {balMsg && (
        <div className="alert alert-success" style={{ marginBottom: 0 }}>
          <Check size={18} />
          <span>{balMsg}</span>
        </div>
      )}

      {loading ? (
        <div style={{ padding: 60 }}><div className="spinner" /></div>
      ) : accounts.length === 0 ? (
        <div className="card empty-state">
          <Building2 size={38} style={{ opacity: 0.4, marginBottom: 10 }} />
          <h3>No bank accounts found</h3>
          <p>Open your first FinVault account to start making deposits and transfers.</p>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Open Account
          </button>
        </div>
      ) : (
        <div className="grid grid-3">
          {accounts.map((a) => (
            <div key={a.id} className="acct-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <span className="badge badge-primary">{a.accountType.replace('_', ' ')}</span>
                  <div className="mono" style={{ fontSize: 15, fontWeight: 700, marginTop: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                    {a.accountNumber}
                    <button
                      onClick={() => handleCopy(a.accountNumber)}
                      style={{ border: 'none', background: 'transparent', color: 'var(--text-muted)', padding: 2 }}
                      title="Copy account number"
                    >
                      {copiedNo === a.accountNumber ? <Check size={14} color="#059669" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>
                <span className={`badge ${a.status === 'ACTIVE' ? 'badge-success' : a.status === 'FROZEN' ? 'badge-warning' : 'badge-danger'}`}>
                  {a.status}
                </span>
              </div>

              <div style={{ padding: '14px 0', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Available Balance</div>
                <div className="tabular" style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>
                  {formatINR(a.balance)}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>IFSC Code</div>
                  <div className="mono" style={{ fontWeight: 600 }}>{a.ifscCode}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Branch</div>
                  <div style={{ fontWeight: 600 }}>{a.branchName}</div>
                </div>
              </div>

              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Opened {formatDateTime(a.createdAt)}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => handleCheckBalance(a.accountNumber)}>
                  <RefreshCw size={14} /> Check Balance
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  disabled={a.status !== 'ACTIVE'}
                  onClick={() => navigate(`/transfer?from=${a.accountNumber}`)}
                >
                  <ArrowLeftRight size={14} /> Transfer
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Open New Bank Account</h3>
              <button className="icon-btn" onClick={() => setShowCreate(false)}><X size={16} /></button>
            </div>

            {createError && (
              <div className="alert alert-error"><AlertCircle size={16} /><span>{createError}</span></div>
            )}

            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label className="form-label">Account Type</label>
                <select
                  className="form-select"
                  value={form.accountType}
                  onChange={(e) => setForm({ ...form, accountType: e.target.value })}
                >
                  <option value="SAVINGS">Savings Account</option>
                  <option value="CURRENT">Current Account</option>
                  <option value="FIXED_DEPOSIT">Fixed Deposit</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Initial Deposit (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-input"
                  value={form.initialDeposit}
                  onChange={(e) => setForm({ ...form, initialDeposit: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Home Branch</label>
                <input
                  className="form-input"
                  value={form.branchName}
                  onChange={(e) => setForm({ ...form, branchName: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

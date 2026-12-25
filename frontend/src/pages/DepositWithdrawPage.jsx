import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { AccountAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR, getErrorMessage } from '../utils/format';

const QUICK_AMOUNTS = [1000, 2500, 5000, 10000, 25000];

export default function DepositWithdrawPage() {
  const { refreshUnread } = useAuth();
  const [mode, setMode] = useState('DEPOSIT');
  const [accounts, setAccounts] = useState([]);
  const [accountNumber, setAccountNumber] = useState('');
  const [amount, setAmount] = useState('5000');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const { data } = await AccountAPI.list();
      const list = data || [];
      setAccounts(list);
      if (!accountNumber && list.length > 0) {
        setAccountNumber(list.find((a) => a.status === 'ACTIVE')?.accountNumber || list[0].accountNumber);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = accounts.find((a) => a.accountNumber === accountNumber);
  const numAmount = Number(amount || 0);
  const insufficient = mode === 'WITHDRAW' && selected && numAmount > Number(selected.balance);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);
    if (!accountNumber) {
      setError('Please select an account.');
      return;
    }
    if (insufficient) {
      setError(`Insufficient balance. Available: ${formatINR(selected.balance)}`);
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        amount: numAmount,
        description: description.trim() || (mode === 'DEPOSIT' ? 'Cash Deposit' : 'Cash Withdrawal'),
      };
      const { data } =
        mode === 'DEPOSIT'
          ? await AccountAPI.deposit(accountNumber, payload)
          : await AccountAPI.withdraw(accountNumber, payload);
      setResult(data);
      setDescription('');
      refreshUnread();
      loadAccounts();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 60 }}><div className="spinner" /></div>;
  }

  const projected = selected
    ? mode === 'DEPOSIT'
      ? Number(selected.balance) + numAmount
      : Number(selected.balance) - numAmount
    : 0;

  return (
    <div className="grid grid-dash">
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Cash Management</h2>
            <p className="card-subtitle">Instant deposits and withdrawals with ledger tracking</p>
          </div>
          <div className="tabs">
            <button type="button" className={`tab-btn ${mode === 'DEPOSIT' ? 'active' : ''}`} onClick={() => { setMode('DEPOSIT'); setError(''); setResult(null); }}>
              Deposit
            </button>
            <button type="button" className={`tab-btn ${mode === 'WITHDRAW' ? 'active' : ''}`} onClick={() => { setMode('WITHDRAW'); setError(''); setResult(null); }}>
              Withdraw
            </button>
          </div>
        </div>

        {error && (
          <div className="alert alert-error"><AlertCircle size={17} /><span>{error}</span></div>
        )}

        {result && (
          <div className="alert alert-success">
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>{result.type === 'DEPOSIT' ? 'Deposit' : 'Withdrawal'} Successful!</strong>{' '}
              {formatINR(result.amount)} {result.type === 'DEPOSIT' ? 'credited to' : 'debited from'}{' '}
              <span className="mono">{result.accountNumber}</span>. Reference:{' '}
              <span className="mono" style={{ fontWeight: 700 }}>{result.referenceNumber}</span>. New balance:{' '}
              <strong>{formatINR(result.balanceAfter)}</strong>.
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Select Account</label>
            <select className="form-select" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} required>
              {accounts.filter((a) => a.status === 'ACTIVE').map((a) => (
                <option key={a.id} value={a.accountNumber}>
                  {a.accountType.replace('_', ' ')} • {a.accountNumber} ({formatINR(a.balance)})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Amount (₹)</label>
            <input
              type="number"
              min="1"
              step="0.01"
              className="form-input tabular"
              style={{ fontSize: 20, fontWeight: 700 }}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
            <div className="chip-row" style={{ marginTop: 8 }}>
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className={`chip tabular ${Number(amount) === amt ? 'active' : ''}`}
                  onClick={() => setAmount(String(amt))}
                >
                  ₹{amt.toLocaleString('en-IN')}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <input
              className="form-input"
              placeholder={mode === 'DEPOSIT' ? 'Salary credit, Cash deposit...' : 'ATM withdrawal, Branch withdrawal...'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className={`btn ${mode === 'DEPOSIT' ? 'btn-success' : 'btn-primary'}`}
            style={{ width: '100%', padding: 13 }}
            disabled={submitting || insufficient}
          >
            {mode === 'DEPOSIT' ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
            {submitting
              ? 'Processing...'
              : `${mode === 'DEPOSIT' ? 'Deposit' : 'Withdraw'} ${numAmount > 0 ? formatINR(numAmount) : ''}`}
          </button>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">Balance Projection</h2>
        <p className="card-subtitle" style={{ marginBottom: 18 }}>Real-time update preview</p>

        <div className="receipt-row">
          <span style={{ color: 'var(--text-muted)' }}>Account</span>
          <span className="mono" style={{ fontWeight: 700 }}>{accountNumber || '—'}</span>
        </div>
        <div className="receipt-row">
          <span style={{ color: 'var(--text-muted)' }}>Operation</span>
          <span className={`badge ${mode === 'DEPOSIT' ? 'badge-success' : 'badge-warning'}`}>{mode}</span>
        </div>
        <div className="receipt-row">
          <span style={{ color: 'var(--text-muted)' }}>Current Balance</span>
          <span className="tabular" style={{ fontWeight: 600 }}>{selected ? formatINR(selected.balance) : '—'}</span>
        </div>
        <div className="receipt-row">
          <span style={{ color: 'var(--text-muted)' }}>Change</span>
          <span className="tabular" style={{ fontWeight: 700, color: mode === 'DEPOSIT' ? 'var(--success)' : 'var(--danger)' }}>
            {mode === 'DEPOSIT' ? '+' : '-'}{formatINR(numAmount)}
          </span>
        </div>
        <div className="receipt-row">
          <span style={{ color: 'var(--text-muted)' }}>Projected Balance</span>
          <span className="tabular" style={{ fontSize: 18, fontWeight: 800, color: insufficient ? 'var(--danger)' : 'var(--text)' }}>
            {selected ? formatINR(projected) : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}

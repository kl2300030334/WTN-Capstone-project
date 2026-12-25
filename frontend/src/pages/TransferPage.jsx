import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Printer,
  X,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { AccountAPI, CustomerAPI, TransferAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatDateTime, getErrorMessage } from '../utils/format';

const QUICK_AMOUNTS = [500, 1000, 5000, 10000, 25000];

export default function TransferPage() {
  const [searchParams] = useSearchParams();
  const { refreshUnread } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const [form, setForm] = useState({
    sourceAccountNumber: searchParams.get('from') || '',
    destinationAccountNumber: searchParams.get('to') || '',
    amount: '5000',
    remarks: 'IMPS Fund Transfer',
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [acctRes, benRes, trfRes] = await Promise.all([
        AccountAPI.list(),
        CustomerAPI.listBeneficiaries(),
        TransferAPI.list(),
      ]);
      const accts = acctRes.data || [];
      setAccounts(accts);
      setBeneficiaries(benRes.data || []);
      setTransfers(trfRes.data || []);
      setForm((prev) => ({
        ...prev,
        sourceAccountNumber: prev.sourceAccountNumber || accts.find((a) => a.status === 'ACTIVE')?.accountNumber || '',
      }));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const selectedSource = accounts.find((a) => a.accountNumber === form.sourceAccountNumber);
  const numericAmount = Number(form.amount || 0);
  const insufficient = selectedSource && numericAmount > Number(selectedSource.balance);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.sourceAccountNumber || !form.destinationAccountNumber) {
      setError('Select a source account and enter a destination account number.');
      return;
    }
    if (form.sourceAccountNumber === form.destinationAccountNumber.trim().toUpperCase()) {
      setError('Source and destination accounts cannot be the same.');
      return;
    }
    if (insufficient) {
      setError(`Insufficient balance. Available in ${form.sourceAccountNumber}: ${formatINR(selectedSource.balance)}`);
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await TransferAPI.send({
        sourceAccountNumber: form.sourceAccountNumber,
        destinationAccountNumber: form.destinationAccountNumber.trim().toUpperCase(),
        amount: numericAmount,
        remarks: form.remarks,
      });
      setReceipt(data);
      refreshUnread();
      loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const copyRef = (ref) => {
    navigator.clipboard.writeText(ref);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 1600);
  };

  if (loading) {
    return <div style={{ padding: 60 }}><div className="spinner" /></div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="grid grid-dash">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Initiate Fund Transfer</h2>
              <p className="card-subtitle">
                Validates balance atomically, processes debit/credit, generates a unique reference number, and streams a Kafka alert.
              </p>
            </div>
            <span className="badge badge-primary"><ShieldCheck size={13} /> Atomic</span>
          </div>

          {error && (
            <div className="alert alert-error">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">From Account</label>
              <select
                className="form-select"
                value={form.sourceAccountNumber}
                onChange={(e) => setForm({ ...form, sourceAccountNumber: e.target.value })}
                required
              >
                <option value="">Select source account</option>
                {accounts.filter((a) => a.status === 'ACTIVE').map((a) => (
                  <option key={a.id} value={a.accountNumber}>
                    {a.accountType.replace('_', ' ')} • {a.accountNumber} ({formatINR(a.balance)})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">To Account Number</label>
              <input
                className="form-input mono"
                placeholder="e.g. ACC1000000002"
                value={form.destinationAccountNumber}
                onChange={(e) => setForm({ ...form, destinationAccountNumber: e.target.value.toUpperCase() })}
                required
              />
              {beneficiaries.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 6 }}>Saved beneficiaries:</div>
                  <div className="chip-row">
                    {beneficiaries.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className={`chip ${form.destinationAccountNumber === b.accountNumber ? 'active' : ''}`}
                        onClick={() => setForm({ ...form, destinationAccountNumber: b.accountNumber })}
                      >
                        {b.nickname || b.name} ({b.accountNumber.slice(-4)})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Amount (₹)</label>
              <input
                type="number"
                min="1"
                step="0.01"
                className="form-input tabular"
                style={{ fontSize: 20, fontWeight: 700 }}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                required
              />
              <div className="chip-row" style={{ marginTop: 8 }}>
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className={`chip tabular ${Number(form.amount) === amt ? 'active' : ''}`}
                    onClick={() => setForm({ ...form, amount: String(amt) })}
                  >
                    ₹{amt.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
              {insufficient && (
                <div style={{ color: 'var(--danger)', fontSize: 12.5, marginTop: 6, fontWeight: 600 }}>
                  Exceeds available balance of {formatINR(selectedSource.balance)}
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Remarks / Reference Note</label>
              <input
                className="form-input"
                placeholder="Rent, Family Support, Invoice Payment..."
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: 13, fontSize: 14.5 }}
              disabled={submitting || insufficient}
            >
              <Send size={16} />
              {submitting ? 'Processing Secure Transfer...' : `Transfer ${numericAmount > 0 ? formatINR(numericAmount) : ''}`}
            </button>
          </form>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <h2 className="card-title">Transfer Preview</h2>
            <p className="card-subtitle">Live validation before execution</p>
          </div>

          <div style={{ padding: 16, borderRadius: 12, background: 'var(--surface-muted)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Route</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
              <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                {form.sourceAccountNumber || '—'}
              </span>
              <ArrowRight size={15} color="#4f46e5" />
              <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>
                {form.destinationAccountNumber || '—'}
              </span>
            </div>
          </div>

          <div className="receipt-row">
            <span style={{ color: 'var(--text-muted)' }}>Current Balance</span>
            <span className="tabular" style={{ fontWeight: 600 }}>
              {selectedSource ? formatINR(selectedSource.balance) : '—'}
            </span>
          </div>
          <div className="receipt-row">
            <span style={{ color: 'var(--text-muted)' }}>Transfer Amount</span>
            <span className="tabular" style={{ fontWeight: 700, color: 'var(--primary)' }}>
              {formatINR(numericAmount)}
            </span>
          </div>
          <div className="receipt-row">
            <span style={{ color: 'var(--text-muted)' }}>Transfer Fee</span>
            <span className="badge badge-success">FREE (₹0.00)</span>
          </div>
          <div className="receipt-row">
            <span style={{ color: 'var(--text-muted)' }}>Projected Balance</span>
            <span className="tabular" style={{ fontWeight: 700, color: insufficient ? 'var(--danger)' : 'var(--text)' }}>
              {selectedSource ? formatINR(Number(selectedSource.balance) - numericAmount) : '—'}
            </span>
          </div>

          <div style={{ marginTop: 'auto', padding: 12, borderRadius: 10, background: 'var(--primary-soft)', color: '#3730a3', fontSize: 12.5 }}>
            <strong>Case Study Tip:</strong> Transfer <strong>₹5,000</strong> from <span className="mono">ACC1000000001</span> to <span className="mono">ACC1000000002</span> to generate a unique <span className="mono">TXN-YYYYMMDD-XXXXXX</span> reference number and trigger Kafka notifications.
          </div>
        </div>
      </div>

      {/* Recent Transfers */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent Fund Transfers</h2>
            <p className="card-subtitle">Executed through FundTransferService</p>
          </div>
        </div>

        {transfers.length === 0 ? (
          <div className="empty-state">No fund transfers yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Reference No.</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Remarks</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((t) => (
                  <tr key={t.id}>
                    <td className="mono" style={{ fontSize: 12.5, fontWeight: 700 }}>{t.referenceNumber}</td>
                    <td className="mono" style={{ fontSize: 12.5 }}>{t.sourceAccountNumber}</td>
                    <td className="mono" style={{ fontSize: 12.5 }}>{t.destinationAccountNumber}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{t.remarks || '—'}</td>
                    <td>
                      <span className={`badge ${t.status === 'COMPLETED' ? 'badge-success' : 'badge-danger'}`}>
                        {t.status}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>{formatDateTime(t.createdAt)}</td>
                    <td className="tabular" style={{ textAlign: 'right', fontWeight: 700 }}>{formatINR(t.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Transfer Receipt Modal */}
      {receipt && (
        <div className="modal-backdrop" onClick={() => setReceipt(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <CheckCircle2 size={24} color="#059669" />
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Transfer Successful</h3>
              </div>
              <button className="icon-btn" onClick={() => setReceipt(null)}><X size={16} /></button>
            </div>

            <div style={{ textAlign: 'center', padding: '14px 0 20px', borderBottom: '1px solid var(--border)', marginBottom: 14 }}>
              <div className="tabular" style={{ fontSize: 34, fontWeight: 800, color: 'var(--success)' }}>
                {formatINR(receipt.amount)}
              </div>
              <div style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 8, background: 'var(--surface-muted)', padding: '6px 12px', borderRadius: 999, border: '1px solid var(--border)' }}>
                <span className="mono" style={{ fontWeight: 700, fontSize: 13 }}>{receipt.referenceNumber}</span>
                <button
                  onClick={() => copyRef(receipt.referenceNumber)}
                  style={{ border: 'none', background: 'transparent', color: 'var(--text-muted)', padding: 0, display: 'flex' }}
                >
                  {copiedRef ? <Check size={14} color="#059669" /> : <Copy size={14} />}
                </button>
              </div>
            </div>

            <div className="receipt-row">
              <span style={{ color: 'var(--text-muted)' }}>Status</span>
              <span className="badge badge-success">{receipt.status}</span>
            </div>
            <div className="receipt-row">
              <span style={{ color: 'var(--text-muted)' }}>From Account</span>
              <span className="mono" style={{ fontWeight: 600 }}>{receipt.sourceAccountNumber}</span>
            </div>
            <div className="receipt-row">
              <span style={{ color: 'var(--text-muted)' }}>To Account</span>
              <span className="mono" style={{ fontWeight: 600 }}>{receipt.destinationAccountNumber}</span>
            </div>
            <div className="receipt-row">
              <span style={{ color: 'var(--text-muted)' }}>Beneficiary</span>
              <span style={{ fontWeight: 600 }}>{receipt.destinationHolderName || '—'}</span>
            </div>
            <div className="receipt-row">
              <span style={{ color: 'var(--text-muted)' }}>Updated Balance</span>
              <span className="tabular" style={{ fontWeight: 700 }}>{formatINR(receipt.sourceBalanceAfter)}</span>
            </div>
            <div className="receipt-row">
              <span style={{ color: 'var(--text-muted)' }}>Date & Time</span>
              <span style={{ fontSize: 12.5 }}>{formatDateTime(receipt.createdAt)}</span>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => window.print()}>
                <Printer size={15} /> Print Receipt
              </button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setReceipt(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

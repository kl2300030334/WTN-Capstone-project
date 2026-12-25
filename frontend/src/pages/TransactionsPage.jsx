import React, { useEffect, useState, useMemo } from 'react';
import { Download, Search, AlertCircle } from 'lucide-react';
import { AccountAPI, TransactionAPI } from '../api/client';
import { formatINR, formatDateTime, exportToCsv, getErrorMessage } from '../utils/format';

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [accountFilter, setAccountFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [acctRes, txnRes] = await Promise.all([
        AccountAPI.list(),
        TransactionAPI.list({
          accountNumber: accountFilter || undefined,
          type: typeFilter !== 'ALL' ? typeFilter : undefined,
          search: search.trim() || undefined,
        }),
      ]);
      setAccounts(acctRes.data || []);
      setTransactions(txnRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountFilter, typeFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadData();
  };

  const summary = useMemo(() => {
    let credits = 0;
    let debits = 0;
    transactions.forEach((t) => {
      if (t.type === 'DEPOSIT' || t.type === 'TRANSFER_CREDIT') credits += Number(t.amount || 0);
      else debits += Number(t.amount || 0);
    });
    return { credits, debits, net: credits - debits };
  }, [transactions]);

  const handleExport = () => {
    exportToCsv(
      'finvault-transactions.csv',
      transactions.map((t) => ({
        Reference: t.referenceNumber,
        Account: t.accountNumber,
        Type: t.type,
        Amount: t.amount,
        BalanceAfter: t.balanceAfter ?? '',
        Counterparty: t.counterpartyAccount ?? '',
        Description: t.description ?? '',
        Status: t.status,
        Date: t.createdAt,
      }))
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="grid grid-3">
        <div className="stat-card">
          <span className="stat-label">Filtered Credits</span>
          <span className="stat-value tabular" style={{ color: 'var(--success)' }}>{formatINR(summary.credits)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Filtered Debits</span>
          <span className="stat-value tabular" style={{ color: 'var(--danger)' }}>{formatINR(summary.debits)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Net Cashflow ({transactions.length} txns)</span>
          <span className="stat-value tabular">{formatINR(summary.net)}</span>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          <AlertCircle size={17} /><span>{error}</span>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <form onSubmit={handleSearch} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, flex: 1, minWidth: 260 }}>
            <div style={{ position: 'relative', flex: '1 1 220px' }}>
              <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                className="form-input"
                style={{ paddingLeft: 36 }}
                placeholder="Search reference, description, or account..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select className="form-select" style={{ width: 190 }} value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
              <option value="">All Accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.accountNumber}>{a.accountNumber}</option>
              ))}
            </select>
            <select className="form-select" style={{ width: 180 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="ALL">All Types</option>
              <option value="DEPOSIT">Deposit</option>
              <option value="WITHDRAWAL">Withdrawal</option>
              <option value="TRANSFER_DEBIT">Transfer Debit</option>
              <option value="TRANSFER_CREDIT">Transfer Credit</option>
            </select>
            <button type="submit" className="btn btn-secondary">Apply</button>
          </form>

          <button className="btn btn-primary btn-sm" onClick={handleExport} disabled={transactions.length === 0}>
            <Download size={15} /> Export CSV
          </button>
        </div>

        {loading ? (
          <div style={{ padding: 50 }}><div className="spinner" /></div>
        ) : transactions.length === 0 ? (
          <div className="empty-state">No transactions match your filters.</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Counterparty</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right' }}>Balance</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => {
                  const isCredit = t.type === 'DEPOSIT' || t.type === 'TRANSFER_CREDIT';
                  return (
                    <tr key={t.id}>
                      <td className="mono" style={{ fontSize: 12, fontWeight: 700 }}>{t.referenceNumber}</td>
                      <td className="mono" style={{ fontSize: 12 }}>{t.accountNumber}</td>
                      <td>
                        <span className={`badge ${isCredit ? 'badge-success' : 'badge-primary'}`}>
                          {t.type.replace('_', ' ')}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>{t.description || '—'}</td>
                      <td className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.counterpartyAccount || '—'}</td>
                      <td><span className={`badge ${t.status === 'SUCCESS' ? 'badge-success' : 'badge-danger'}`}>{t.status}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{formatDateTime(t.createdAt)}</td>
                      <td className="tabular" style={{ textAlign: 'right', fontWeight: 700, color: isCredit ? 'var(--success)' : 'var(--danger)' }}>
                        {isCredit ? '+' : '-'}{formatINR(t.amount)}
                      </td>
                      <td className="tabular" style={{ textAlign: 'right', fontWeight: 600 }}>
                        {t.balanceAfter != null ? formatINR(t.balanceAfter) : '—'}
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

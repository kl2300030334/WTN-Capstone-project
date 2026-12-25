import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Send, Users, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { CustomerAPI } from '../api/client';
import { getErrorMessage } from '../utils/format';

export default function BeneficiariesPage() {
  const navigate = useNavigate();
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    name: '',
    accountNumber: '',
    bankName: 'FinVault Bank',
    ifscCode: 'FINV0001001',
    nickname: '',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await CustomerAPI.listBeneficiaries();
      setBeneficiaries(data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      await CustomerAPI.addBeneficiary(form);
      setShowAdd(false);
      setForm({ name: '', accountNumber: '', bankName: 'FinVault Bank', ifscCode: 'FINV0001001', nickname: '' });
      load();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this beneficiary?')) return;
    try {
      await CustomerAPI.deleteBeneficiary(id);
      setBeneficiaries((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <p style={{ margin: 0, color: 'var(--text-muted)' }}>
          Manage verified payees for instant one-click fund transfers.
        </p>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
          <Plus size={16} /> Add Beneficiary
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          <AlertCircle size={17} /><span>{error}</span>
        </div>
      )}

      {loading ? (
        <div style={{ padding: 60 }}><div className="spinner" /></div>
      ) : beneficiaries.length === 0 ? (
        <div className="card empty-state">
          <Users size={38} style={{ opacity: 0.4, marginBottom: 10 }} />
          <h3>No beneficiaries saved</h3>
          <p>Add a recipient account to make transfers faster and error-free.</p>
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
            <Plus size={16} /> Add First Beneficiary
          </button>
        </div>
      ) : (
        <div className="grid grid-3">
          {beneficiaries.map((b) => (
            <div key={b.id} className="acct-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div className="avatar">
                    {b.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{b.name}</div>
                    {b.nickname && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{b.nickname}</div>}
                  </div>
                </div>
                {b.verified && (
                  <span className="badge badge-success"><CheckCircle2 size={12} /> Verified</span>
                )}
              </div>

              <div style={{ display: 'grid', gap: 6, padding: '12px 0', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Account No.</span>
                  <span className="mono" style={{ fontWeight: 700 }}>{b.accountNumber}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Bank</span>
                  <span style={{ fontWeight: 600 }}>{b.bankName}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>IFSC</span>
                  <span className="mono" style={{ fontWeight: 600 }}>{b.ifscCode}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => navigate(`/transfer?to=${b.accountNumber}`)}>
                  <Send size={14} /> Send Money
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(b.id)} title="Delete beneficiary">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Add Beneficiary</h3>
              <button className="icon-btn" onClick={() => setShowAdd(false)}><X size={16} /></button>
            </div>

            {formError && (
              <div className="alert alert-error"><AlertCircle size={16} /><span>{formError}</span></div>
            )}

            <form onSubmit={handleAdd}>
              <div className="form-group">
                <label className="form-label">Beneficiary Full Name</label>
                <input className="form-input" placeholder="Priya Patel" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Account Number</label>
                <input className="form-input mono" placeholder="ACC1000000002" value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value.toUpperCase() })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Bank Name</label>
                <input className="form-input" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">IFSC Code</label>
                <input className="form-input mono" value={form.ifscCode} onChange={(e) => setForm({ ...form, ifscCode: e.target.value.toUpperCase() })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Nickname (Optional)</label>
                <input className="form-input" placeholder="Family, Rent, etc." value={form.nickname} onChange={(e) => setForm({ ...form, nickname: e.target.value })} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Beneficiary'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

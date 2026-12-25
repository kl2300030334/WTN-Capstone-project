import React, { useEffect, useState } from 'react';
import { Save, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { CustomerAPI } from '../api/client';
import { getErrorMessage } from '../utils/format';

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    address: '',
    city: '',
    panNumber: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const { data } = await CustomerAPI.getProfile();
        setProfile(data);
        setForm({
          fullName: data.fullName || '',
          phone: data.phone || '',
          address: data.address || '',
          city: data.city || '',
          panNumber: data.panNumber || '',
        });
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const { data } = await CustomerAPI.updateProfile(form);
      setProfile(data);
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 60 }}><div className="spinner" /></div>;
  }

  const kycBadge =
    profile?.kycStatus === 'VERIFIED'
      ? 'badge-success'
      : profile?.kycStatus === 'REJECTED'
      ? 'badge-danger'
      : 'badge-warning';

  return (
    <div className="grid grid-dash">
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Personal Information</h2>
            <p className="card-subtitle">Managed by CustomerService</p>
          </div>
          <span className={`badge ${kycBadge}`}>
            <ShieldCheck size={13} /> KYC: {profile?.kycStatus || 'PENDING'}
          </span>
        </div>

        {error && <div className="alert alert-error"><AlertCircle size={17} /><span>{error}</span></div>}
        {success && <div className="alert alert-success"><CheckCircle2 size={17} /><span>{success}</span></div>}

        <form onSubmit={handleSave}>
          <div className="grid grid-2">
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input className="form-input" value={profile?.email || ''} disabled style={{ background: 'var(--surface-muted)' }} />
            </div>
          </div>

          <div className="grid grid-2">
            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input className="form-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">PAN Number</label>
              <input className="form-input mono" placeholder="ABCDE1234F" value={form.panNumber} onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })} />
            </div>
          </div>

          <div className="grid grid-2">
            <div className="form-group">
              <label className="form-label">Street Address</label>
              <input className="form-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">City</label>
              <input className="form-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: 14 }}>KYC & Security Status</h2>
        <div className="receipt-row">
          <span style={{ color: 'var(--text-muted)' }}>Customer ID</span>
          <span className="mono" style={{ fontWeight: 700 }}>CUS-{String(profile?.id || 0).padStart(5, '0')}</span>
        </div>
        <div className="receipt-row">
          <span style={{ color: 'var(--text-muted)' }}>KYC Verification</span>
          <span className={`badge ${kycBadge}`}>{profile?.kycStatus || 'PENDING'}</span>
        </div>
        <div className="receipt-row">
          <span style={{ color: 'var(--text-muted)' }}>Two-Step Auth</span>
          <span className="badge badge-primary">JWT Active</span>
        </div>
        <div className="receipt-row">
          <span style={{ color: 'var(--text-muted)' }}>Notifications</span>
          <span className="badge badge-success">Kafka Enabled</span>
        </div>
      </div>
    </div>
  );
}

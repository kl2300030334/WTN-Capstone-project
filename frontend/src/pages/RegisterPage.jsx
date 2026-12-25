import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../utils/format';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(form);
      navigate('/accounts');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div className="aurora-orb aurora-orb-1" />
        <div className="aurora-orb aurora-orb-2" />
        <div className="aurora-orb aurora-orb-3" />

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative', zIndex: 1 }}>
          <div className="brand-mark">F</div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>FinVault</div>
            <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.6)' }}>Digital Banking</div>
          </div>
        </div>

        <div style={{ position: 'relative', zIndex: 1, margin: '24px 0' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 12px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              color: '#c7d2fe',
              background: 'rgba(99, 102, 241, 0.18)',
              border: '1px solid rgba(165, 180, 252, 0.3)',
              marginBottom: 16,
            }}
          >
            <Sparkles size={13} /> Paperless Onboarding
          </div>

          <h1 style={{ fontSize: 42, lineHeight: 1.09, fontWeight: 800, letterSpacing: '-0.04em', margin: '0 0 14px', maxWidth: 460 }}>
            Start banking{' '}
            <span className="gradient-text">smarter today.</span>
          </h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, color: 'rgba(255,255,255,0.72)', maxWidth: 420, margin: 0 }}>
            Create your profile once and unlock Savings, Current, and Fixed Deposit accounts in seconds.
          </p>

          <div className="onboard-steps">
            {[
              { n: '1', title: 'Create your profile', desc: 'Quick, secure sign-up with your basic details' },
              { n: '2', title: 'Open your account', desc: 'Choose Savings, Current, or Fixed Deposit' },
              { n: '3', title: 'Move money freely', desc: 'Instant transfers, deposits & live statements' },
            ].map((step) => (
              <div key={step.n} className="onboard-step">
                <div className="step-num">{step.n}</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{step.title}</div>
                  <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.68)' }}>{step.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="auth-metrics">
          <div>
            <div className="auth-metric-val">2 min</div>
            <div className="auth-metric-label">Avg. Setup Time</div>
          </div>
          <div>
            <div className="auth-metric-val">Free</div>
            <div className="auth-metric-label">Account Opening</div>
          </div>
          <div>
            <div className="auth-metric-val">24/7</div>
            <div className="auth-metric-label">Instant Access</div>
          </div>
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card-wrap">
          <div className="auth-card">
            <h2 style={{ margin: '0 0 6px', fontSize: 25, fontWeight: 800, letterSpacing: '-0.025em' }}>Create account</h2>
            <p style={{ margin: '0 0 22px', color: 'var(--text-muted)', fontSize: 13.5 }}>
              Register as a new FinVault banking customer
            </p>

            {error && (
              <div className="alert alert-error">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input name="fullName" className="form-input" placeholder="Aarav Mehta" value={form.fullName} onChange={handleChange} required />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input name="email" type="email" className="form-input" placeholder="aarav@example.com" value={form.email} onChange={handleChange} required />
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input name="phone" className="form-input" placeholder="+91-9876543210" value={form.phone} onChange={handleChange} required />
              </div>

              <div className="form-group">
                <label className="form-label">Residential Address</label>
                <input name="address" className="form-input" placeholder="Street, City" value={form.address} onChange={handleChange} />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <div className="input-with-action">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    minLength={6}
                    className="form-input"
                    style={{ paddingRight: 40 }}
                    placeholder="Minimum 6 characters"
                    value={form.password}
                    onChange={handleChange}
                    required
                  />
                  <button
                    type="button"
                    className="input-action-btn"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '12.5px', marginTop: 4 }} disabled={loading}>
                {loading ? 'Creating account...' : 'Create Banking Profile'}
                {!loading && <ArrowRight size={16} />}
              </button>
            </form>

            <div style={{ textAlign: 'center', marginTop: 18, fontSize: 13.5, color: 'var(--text-muted)' }}>
              Already registered?{' '}
              <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

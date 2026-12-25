import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Sparkles,
  TrendingUp,
  Wifi,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../utils/format';

const CARD_THEMES = {
  platinum: {
    label: 'Platinum Savings',
    tier: 'PLATINUM',
    number: '4532  ••••  ••••  4829',
    balance: '₹75,000.00',
    tag: 'Savings • Active',
    accent: '#34d399',
  },
  obsidian: {
    label: 'Obsidian Business',
    tier: 'BUSINESS',
    number: '5294  ••••  ••••  9104',
    balance: '₹1,20,000.00',
    tag: 'Current • Active',
    accent: '#fbbf24',
  },
};

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [activeCard, setActiveCard] = useState('platinum');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const card = CARD_THEMES[activeCard];

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - y) * 14,
      ry: (x - 0.5) * 16,
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'ADMIN' ? '/admin' : '/');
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

        {/* Brand Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="brand-mark">F</div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>FinVault</div>
              <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.6)' }}>Digital Banking</div>
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 12px',
              borderRadius: 999,
              fontSize: 11.5,
              fontWeight: 600,
              color: 'rgba(255,255,255,0.86)',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.14)',
            }}
          >
            <span className="live-pulse" /> Online 24/7
          </div>
        </div>

        {/* Center Creative Showcase */}
        <div style={{ position: 'relative', zIndex: 1, margin: '22px 0' }}>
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
            <Sparkles size={13} /> Next-Generation Banking
          </div>

          <h1 style={{ fontSize: 44, lineHeight: 1.08, fontWeight: 800, letterSpacing: '-0.04em', margin: '0 0 14px', maxWidth: 490 }}>
            Your money,{' '}
            <span className="gradient-text">effortlessly in motion.</span>
          </h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, color: 'rgba(255,255,255,0.72)', maxWidth: 430, margin: 0 }}>
            Move funds instantly, switch smoothly between accounts, and watch your balance grow in real time.
          </p>

          {/* Interactive 3D Tilt Card Stage */}
          <div className="card-stage" onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}>
            <div className="floating-spark">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <TrendingUp size={13} color="#34d399" />
                <span style={{ fontSize: 11, fontWeight: 700, color: '#34d399' }}>+12.4% this month</span>
              </div>
              <svg width="116" height="28" viewBox="0 0 116 28" fill="none">
                <path
                  className="spark-path"
                  d="M2 24 C18 22, 24 14, 38 17 C54 20, 62 9, 78 12 C94 15, 102 4, 114 3"
                  stroke="url(#sparkGrad)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <defs>
                  <linearGradient id="sparkGrad" x1="0" y1="0" x2="116" y2="0" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#818cf8" />
                    <stop offset="1" stopColor="#34d399" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            <div
              className="card-stack"
              style={{
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              }}
            >
              <div className="vault-card-back" />

              <div className={`vault-card ${activeCard === 'obsidian' ? 'obsidian' : ''}`}>
                <div
                  className="vault-card-sheen"
                  style={{
                    background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.28) 0%, transparent 55%)`,
                  }}
                />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1 }}>
                  <div className="vault-card-chip" />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: 0.9 }}>
                    <Wifi size={17} style={{ transform: 'rotate(90deg)' }} />
                    <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.14em' }}>{card.tier}</span>
                  </div>
                </div>

                <div className="mono" style={{ fontSize: 19.5, letterSpacing: '0.15em', fontWeight: 600, color: 'rgba(255,255,255,0.96)', position: 'relative', zIndex: 1 }}>
                  {card.number}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', position: 'relative', zIndex: 1 }}>
                  <div>
                    <div style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'rgba(255,255,255,0.56)' }}>
                      {card.label}
                    </div>
                    <div className="tabular" style={{ fontSize: 24, fontWeight: 800, marginTop: 2, letterSpacing: '-0.02em' }}>
                      {card.balance}
                    </div>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: card.accent }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: card.accent }} />
                    {card.tag}
                  </div>
                </div>
              </div>
            </div>

            <div className="floating-toast">
              <div style={{ width: 32, height: 32, borderRadius: 10, background: 'rgba(52, 211, 153, 0.16)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ArrowDownLeft size={17} />
              </div>
              <div>
                <div className="tabular" style={{ fontSize: 13.5, fontWeight: 700, color: '#fff' }}>+₹5,000.00 Received</div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.62)' }}>Instant transfer • Just now</div>
              </div>
            </div>
          </div>

          <div className="card-switcher">
            <button
              type="button"
              className={`card-switch-btn ${activeCard === 'platinum' ? 'active' : ''}`}
              onClick={() => setActiveCard('platinum')}
            >
              Platinum Savings
            </button>
            <button
              type="button"
              className={`card-switch-btn ${activeCard === 'obsidian' ? 'active' : ''}`}
              onClick={() => setActiveCard('obsidian')}
            >
              Obsidian Business
            </button>
          </div>
        </div>

        {/* Bottom Minimal Metrics */}
        <div className="auth-metrics">
          <div>
            <div className="auth-metric-val">₹0</div>
            <div className="auth-metric-label">Transfer Fees</div>
          </div>
          <div>
            <div className="auth-metric-val">Instant</div>
            <div className="auth-metric-label">24/7 Settlement</div>
          </div>
          <div>
            <div className="auth-metric-val">256-bit</div>
            <div className="auth-metric-label">Vault Protection</div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="auth-form-side">
        <div className="auth-card-wrap">
          <div className="auth-card">
            <div style={{ width: 46, height: 46, borderRadius: 13, background: 'linear-gradient(135deg, #eef2ff 0%, #e0f2fe 100%)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
              <Lock size={20} />
            </div>
            <h2 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800, letterSpacing: '-0.025em' }}>Welcome back</h2>
            <p style={{ margin: '0 0 26px', color: 'var(--text-muted)', fontSize: 13.5 }}>
              Sign in to access your FinVault accounts
            </p>

            {error && (
              <div className="alert alert-error">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="you@finvault.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <div className="input-with-action">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    style={{ paddingRight: 40 }}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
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

              <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '12.5px', marginTop: 6, fontSize: 14 }} disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In Securely'}
                {!loading && <ArrowRight size={16} />}
              </button>
            </form>

            <div style={{ textAlign: 'center', marginTop: 22, fontSize: 13.5, color: 'var(--text-muted)' }}>
              New to FinVault?{' '}
              <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Create an account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

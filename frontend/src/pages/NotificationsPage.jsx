import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, ArrowLeftRight, Wallet, Shield, AlertCircle } from 'lucide-react';
import { NotificationAPI } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, getErrorMessage } from '../utils/format';

export default function NotificationsPage() {
  const { refreshUnread } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await NotificationAPI.list();
      setItems(data || []);
      refreshUnread();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markOne = async (id) => {
    try {
      await NotificationAPI.markRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, readFlag: true } : n)));
      refreshUnread();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const markAll = async () => {
    try {
      await NotificationAPI.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, readFlag: true })));
      refreshUnread();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const iconFor = (type) => {
    if (type === 'TRANSFER') return <ArrowLeftRight size={17} />;
    if (type === 'TRANSACTION') return <Wallet size={17} />;
    if (type === 'SECURITY') return <Shield size={17} />;
    return <Bell size={17} />;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <p style={{ margin: 0, color: 'var(--text-muted)' }}>
          Real-time banking alerts consumed via Apache Kafka by NotificationService.
        </p>
        <button className="btn btn-secondary btn-sm" onClick={markAll} disabled={items.every((n) => n.readFlag)}>
          <CheckCheck size={15} /> Mark All as Read
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          <AlertCircle size={17} /><span>{error}</span>
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 60 }}><div className="spinner" /></div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <Bell size={34} style={{ opacity: 0.4, marginBottom: 8 }} />
            <p>You're all caught up! No notifications yet.</p>
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              style={{
                display: 'flex',
                gap: 14,
                alignItems: 'flex-start',
                padding: '16px 22px',
                borderBottom: '1px solid var(--border)',
                background: n.readFlag ? '#fff' : '#f5f7ff',
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: n.readFlag ? '#f1f5f9' : '#e0e7ff',
                  color: n.readFlag ? '#64748b' : '#4f46e5',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {iconFor(n.type)}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <strong style={{ fontSize: 14 }}>{n.title}</strong>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {formatDateTime(n.createdAt)}
                  </span>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>{n.message}</p>
                {n.referenceNumber && (
                  <span className="mono badge badge-neutral" style={{ marginTop: 8 }}>{n.referenceNumber}</span>
                )}
              </div>
              {!n.readFlag && (
                <button className="btn btn-secondary btn-sm" onClick={() => markOne(n.id)}>
                  Mark read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

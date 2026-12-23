import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { AlertBanner } from '../../components/common/Toast';
import { PageHeader, SectionCard } from '../../components/common/DashboardPrimitives';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmDialog } from '../../components/common/Modal';
import { IconBell, IconTrash } from '../../components/common/Icons';

export function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setItems(res.data.items || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      setError(err.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`, {});
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all', {});
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      setSuccess('All notifications marked as read.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await api.delete(`/notifications/${deleteTarget.id}`);
      setItems((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      if (!deleteTarget.is_read) setUnreadCount((count) => Math.max(0, count - 1));
      setSuccess('Notification deleted.');
      setDeleteTarget(null);
    } catch (err) {
      setError(err.message || 'Unable to delete notification.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-[18px]">
      <PageHeader
        title="Notifications"
        description={`Credential issuance, delivery, revocation, and verification alerts (${unreadCount} unread).`}
        actions={
          unreadCount > 0 && (
            <button type="button" onClick={handleMarkAllRead} className="pc-btn pc-btn-coral px-4 py-2.5 text-sm">
              Mark All Read
            </button>
          )
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <SectionCard>
        {loading ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-16 bg-[#EEF5F2] rounded-[14px]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 rounded-full bg-[#DCF5EE] text-[#0B7A60] flex items-center justify-center mx-auto mb-3">
              <IconBell className="w-6 h-6" />
            </div>
            <h3 className="font-display text-[17px] font-bold text-[#0D2B2C]">All Caught Up</h3>
            <p className="text-sm text-[#5F7A78] mt-1">You have no notifications at this time.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#D6E5E0]">
            {items.map((n, idx) => (
              <div
                key={n.id}
                style={{ '--stagger-index': Math.min(idx, 8) }}
                className={`animate-stagger py-4 px-3 rounded-[14px] flex flex-wrap items-start justify-between gap-4 transition ${
                  n.is_read ? 'opacity-75' : 'bg-[#DCF5EE]/35'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <p className="font-display text-sm font-bold text-[#0D2B2C]">{n.title}</p>
                    <StatusBadge value={n.is_read ? 'ACTIVE' : 'PENDING'} label={n.is_read ? 'Read' : 'Unread'} />
                  </div>
                  <p className="text-sm text-[#5F7A78]">{n.message}</p>
                  <p className="text-xs text-[#5F7A78]">
                    {n.created_at ? new Date(n.created_at).toLocaleString() : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="pc-btn pc-btn-secondary px-3.5 py-1.5 text-xs"
                    >
                      Mark Read
                    </button>
                  )}
                  <button
                    type="button"
                    title="Delete notification"
                    aria-label={`Delete notification: ${n.title}`}
                    onClick={() => setDeleteTarget(n)}
                    className="text-[#C2401F] hover:text-[#9E3017] p-1 rounded-md"
                  >
                    <IconTrash className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={busy}
        danger
        title="Delete Notification"
        message={`Delete "${deleteTarget?.title || 'this notification'}"? It will be permanently removed and will no longer be displayed.`}
        confirmLabel="Delete"
      />
    </div>
  );
}

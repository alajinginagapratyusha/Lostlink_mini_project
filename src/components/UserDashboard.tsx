import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import type {
  ClaimRecord,
  ItemReport,
  ItemType,
  NotificationRecord,
  User,
} from '../types';

interface UserDashboardProps {
  user: User | null;
  onRequireAuth: () => void;
  onStartReport: (type: ItemType) => void;
  onEditItem: (item: ItemReport) => void;
  onSelectItem: (itemId: string) => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function UserDashboard({
  user,
  onRequireAuth,
  onStartReport,
  onEditItem,
  onSelectItem,
  onDataChanged,
  onNotify,
}: UserDashboardProps) {
  const [myItems, setMyItems] = useState<ItemReport[]>([]);
  const [outgoingClaims, setOutgoingClaims] = useState<ClaimRecord[]>([]);
  const [incomingClaims, setIncomingClaims] = useState<ClaimRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadDashboard = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [itemsRes, claimsRes, notifRes] = await Promise.all([
        api.listItems({ mine: true }),
        api.getMyClaims(),
        api.getNotifications(),
      ]);
      setMyItems(itemsRes.items);
      setOutgoingClaims(claimsRes.outgoing);
      setIncomingClaims(claimsRes.incoming);
      setNotifications(notifRes.notifications);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.user_id]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14 animate-enter">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">User Dashboard</h1>
          <p className="text-sm text-slate-600">
            Sign in to view your lost and found reports, smart match alerts, and claim statuses.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  const lostReports = myItems.filter((i) => i.item_type === 'Lost');
  const foundReports = myItems.filter((i) => i.item_type === 'Found');
  const returnedCount = myItems.filter((i) => i.status === 'Returned').length;
  const pendingClaimsCount =
    outgoingClaims.filter((c) => c.claim_status === 'Pending').length +
    incomingClaims.filter((c) => c.claim_status === 'Pending').length;
  const approvedClaimsCount =
    outgoingClaims.filter((c) => c.claim_status === 'Approved').length +
    incomingClaims.filter((c) => c.claim_status === 'Approved').length;

  const handleDelete = async (itemId: string) => {
    try {
      await api.deleteItem(itemId);
      setConfirmDeleteId(null);
      onNotify('success', 'Report deleted.');
      await loadDashboard();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to delete report.');
    }
  };

  const handleReturn = async (itemId: string) => {
    try {
      await api.markReturned(itemId);
      onNotify('success', 'Item marked as Returned.');
      await loadDashboard();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to update item status.');
    }
  };

  const handleReviewClaim = async (claimId: string, decision: 'Approved' | 'Rejected') => {
    try {
      await api.reviewClaim(claimId, decision);
      onNotify('success', `Claim ${decision.toLowerCase()}.`);
      await loadDashboard();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update claim.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      await loadDashboard();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update notifications.');
    }
  };

  const handleNotificationClick = async (notif: NotificationRecord) => {
    if (!notif.is_read) {
      await api.markNotificationRead(notif.notification_id).catch(() => {});
      onDataChanged();
    }
    if (notif.related_item_id) {
      onSelectItem(notif.related_item_id);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-enter">
      {/* Welcome Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-violet-700">Personal Recovery Workspace</p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {user.email} · {user.phone}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onStartReport('Lost')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Report Lost
          </button>
          <button
            type="button"
            onClick={() => onStartReport('Found')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-violet-800 bg-violet-100 hover:bg-violet-200 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Report Found
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Lost Reports</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {lostReports.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Found Reports</p>
          <p className="mt-1 font-display text-2xl font-bold text-blue-700 tabular-nums">
            {foundReports.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Pending Claims</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {pendingClaimsCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Approved Claims</p>
          <p className="mt-1 font-display text-2xl font-bold text-violet-700 tabular-nums">
            {approvedClaimsCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-slate-500">Returned Items</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {returnedCount}
          </p>
        </div>
      </div>

      {/* Notifications */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-600" />
            Smart Match &amp; Claim Notifications
          </h2>
          {notifications.some((n) => !n.is_read) && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              Mark all read
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">
            No alerts yet. You will be notified when Smart Matching finds potential pairs or when a
            claim is updated.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.slice(0, 8).map((n) => (
              <div
                key={n.notification_id}
                className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  n.is_read ? 'opacity-70' : ''
                }`}
              >
                <div className="space-y-0.5">
                  <p className={`text-sm ${n.is_read ? 'text-slate-600' : 'text-slate-900 font-medium'}`}>
                    {n.message}
                  </p>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
                {n.related_item_id && (
                  <button
                    type="button"
                    onClick={() => handleNotificationClick(n)}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer self-start sm:self-center shrink-0"
                  >
                    View Report
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* My Reports */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          My Lost &amp; Found Reports ({myItems.length})
        </h2>

        {loading ? (
          <p className="text-sm text-slate-500">Loading your reports...</p>
        ) : myItems.length === 0 ? (
          <p className="text-sm text-slate-500">
            You haven&apos;t reported any lost or found items yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 pr-4">Item</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Date &amp; Location</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myItems.map((item) => (
                  <tr key={item.item_id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4">
                      <button
                        type="button"
                        onClick={() => onSelectItem(item.item_id)}
                        className="font-semibold text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                      >
                        {item.item_name}
                      </button>
                      <p className="text-xs text-slate-500">{item.category}</p>
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`text-xs font-semibold ${
                          item.item_type === 'Lost' ? 'text-rose-700' : 'text-blue-700'
                        }`}
                      >
                        {item.item_type}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-600">
                      <div className="tabular-nums">{item.date}</div>
                      <div className="text-slate-500">{item.location}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-semibold text-slate-700">
                      {item.status}
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {item.status !== 'Returned' && (
                          <button
                            type="button"
                            onClick={() => handleReturn(item.item_id)}
                            title="Mark as Returned"
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          title="Edit Report"
                          className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === item.item_id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(item.item_id)}
                              className="px-2 py-1 text-xs font-semibold text-white bg-rose-600 rounded cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs text-slate-600 bg-slate-100 rounded cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.item_id)}
                            title="Delete Report"
                            className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Claims Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Outgoing Claims */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Claims I Submitted ({outgoingClaims.length})
          </h2>
          {outgoingClaims.length === 0 ? (
            <p className="text-sm text-slate-500">You have not submitted any claims yet.</p>
          ) : (
            <div className="space-y-3">
              {outgoingClaims.map((c) => (
                <div
                  key={c.claim_id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectItem(c.item_id)}
                      className="font-semibold text-sm text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                    >
                      {c.item_name}
                    </button>
                    <span
                      className={`text-xs font-semibold ${
                        c.claim_status === 'Approved'
                          ? 'text-emerald-700'
                          : c.claim_status === 'Rejected'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {c.claim_status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{c.claim_description}</p>
                  {c.owner_email && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      Approved Handover Contact: {c.owner_name} ({c.owner_email} · {c.owner_phone})
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Incoming Claims */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Claims Received on My Items ({incomingClaims.length})
          </h2>
          {incomingClaims.length === 0 ? (
            <p className="text-sm text-slate-500">No incoming claims to review.</p>
          ) : (
            <div className="space-y-3">
              {incomingClaims.map((c) => (
                <div
                  key={c.claim_id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectItem(c.item_id)}
                      className="font-semibold text-sm text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                    >
                      {c.item_name}
                    </button>
                    <span className="text-xs font-semibold text-slate-700">{c.claim_status}</span>
                  </div>
                  <p className="text-xs text-slate-500">Claimant: {c.claimant_name}</p>
                  <p className="text-xs text-slate-700">{c.claim_description}</p>
                  {c.claimant_email && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      Claimant Contact: {c.claimant_email} · {c.claimant_phone}
                    </div>
                  )}
                  {c.claim_status === 'Pending' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleReviewClaim(c.claim_id, 'Approved')}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                      >
                        Approve Claim
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewClaim(c.claim_id, 'Rejected')}
                        className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

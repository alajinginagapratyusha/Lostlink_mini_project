import { useEffect, useState } from 'react';
import { Shield, Trash2 } from 'lucide-react';
import { api } from '../api';
import {
  ITEM_STATUSES,
  type ClaimRecord,
  type ContactMessage,
  type ItemReport,
  type ItemStatus,
  type User,
} from '../types';

interface AdminDashboardProps {
  user: User | null;
  onSelectItem: (itemId: string) => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

type AdminTab = 'items' | 'claims' | 'users' | 'messages';

export function AdminDashboard({
  user,
  onSelectItem,
  onDataChanged,
  onNotify,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('items');
  const [users, setUsers] = useState<User[]>([]);
  const [items, setItems] = useState<ItemReport[]>([]);
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);

  const loadAdmin = async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const res = await api.getAdminOverview();
      setUsers(res.users);
      setItems(res.items);
      setClaims(res.claims);
      setMessages(res.messages);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.user_id, user?.role]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center space-y-2">
          <Shield className="w-8 h-8 text-rose-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-900">
            Administrator Access Required
          </h1>
          <p className="text-sm text-slate-600">
            This console is restricted to authorized LostLink administrators.
          </p>
        </div>
      </div>
    );
  }

  const totalLost = items.filter((i) => i.item_type === 'Lost').length;
  const totalFound = items.filter((i) => i.item_type === 'Found').length;
  const totalReturned = items.filter((i) => i.status === 'Returned').length;
  const pendingClaims = claims.filter((c) => c.claim_status === 'Pending').length;

  const handleStatusChange = async (itemId: string, status: ItemStatus) => {
    try {
      await api.adminUpdateItemStatus(itemId, status);
      onNotify('success', `Report status updated to ${status}.`);
      await loadAdmin();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    try {
      await api.deleteItem(itemId);
      setConfirmDeleteItemId(null);
      onNotify('success', 'Report removed by administrator.');
      await loadAdmin();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to remove report.');
    }
  };

  const handleReviewClaim = async (claimId: string, decision: 'Approved' | 'Rejected') => {
    try {
      await api.reviewClaim(claimId, decision);
      onNotify('success', `Claim ${decision.toLowerCase()}.`);
      await loadAdmin();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update claim.');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await api.adminDeleteUser(userId);
      onNotify('success', 'User removed.');
      await loadAdmin();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to delete user.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-violet-700">System Moderation &amp; Governance</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Admin Dashboard
          </h1>
        </div>

        <div className="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl self-start">
          {(
            [
              { id: 'items', label: `Reports (${items.length})` },
              { id: 'claims', label: `Claims (${claims.length})` },
              { id: 'users', label: `Users (${users.length})` },
              { id: 'messages', label: `Inquiries (${messages.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-white text-violet-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Admin KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Registered Users</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {users.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Lost Reports</p>
          <p className="mt-1 font-display text-2xl font-bold text-rose-700 tabular-nums">
            {totalLost}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Found Reports</p>
          <p className="mt-1 font-display text-2xl font-bold text-blue-700 tabular-nums">
            {totalFound}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Pending Claims</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {pendingClaims}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-slate-500">Returned Items</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {totalReturned}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500">
          Loading administrative records...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 overflow-x-auto">
          {tab === 'items' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 pr-4">Item &amp; Category</th>
                  <th className="py-3 px-3">Reporter</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Status Control</th>
                  <th className="py-3 pl-3 text-right">Moderate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.item_id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => onSelectItem(item.item_id)}
                        className="font-semibold text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                      >
                        {item.item_name}
                      </button>
                      <p className="text-xs text-slate-500">
                        {item.category} · {item.location} ·{' '}
                        <span className="tabular-nums">{item.date}</span>
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{item.reporter_name}</div>
                      <div>{item.reporter_email}</div>
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold">
                      <span className={item.item_type === 'Lost' ? 'text-rose-700' : 'text-blue-700'}>
                        {item.item_type}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        aria-label={`Update status for ${item.item_name}`}
                        value={item.status}
                        onChange={(e) =>
                          handleStatusChange(item.item_id, e.target.value as ItemStatus)
                        }
                        className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-violet-600"
                      >
                        {ITEM_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {confirmDeleteItemId === item.item_id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.item_id)}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 rounded cursor-pointer"
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteItemId(null)}
                            className="px-2 py-1 text-xs text-slate-600 bg-slate-100 rounded cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteItemId(item.item_id)}
                          title="Delete duplicate or inappropriate report"
                          className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'claims' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 pr-4">Item</th>
                  <th className="py-3 px-3">Claimant</th>
                  <th className="py-3 px-3">Verification Details</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {claims.map((c) => (
                  <tr key={c.claim_id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => onSelectItem(c.item_id)}
                        className="font-semibold text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                      >
                        {c.item_name}
                      </button>
                      <p className="text-xs text-slate-500">Owner: {c.owner_name}</p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{c.claimant_name}</div>
                      <div>{c.claimant_email}</div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 max-w-xs">
                      {c.claim_description}
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold">{c.claim_status}</td>
                    <td className="py-3 pl-3 text-right">
                      {c.claim_status === 'Pending' ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleReviewClaim(c.claim_id, 'Approved')}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewClaim(c.claim_id, 'Rejected')}
                            className="px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'users' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 pr-4">Name</th>
                  <th className="py-3 px-3">Email</th>
                  <th className="py-3 px-3">Phone</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.user_id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-semibold text-slate-900">{u.name}</td>
                    <td className="py-3 px-3 text-xs text-slate-600">{u.email}</td>
                    <td className="py-3 px-3 text-xs text-slate-600 tabular-nums">{u.phone}</td>
                    <td className="py-3 px-3 text-xs font-semibold">
                      <span className={u.role === 'admin' ? 'text-violet-700' : 'text-slate-700'}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {u.user_id !== user.user_id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u.user_id)}
                          className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer"
                          title="Remove user"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Current Admin</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'messages' && (
            <div className="space-y-3">
              {messages.length === 0 ? (
                <p className="text-sm text-slate-500">No contact inquiries submitted yet.</p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.message_id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">
                        {m.name} ({m.email})
                      </span>
                      <span className="tabular-nums">
                        {new Date(m.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-blue-800">{m.subject}</p>
                    <p className="text-xs text-slate-700">{m.message}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

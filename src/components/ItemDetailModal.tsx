import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { ClaimRecord, ItemReport, SmartMatchItem, User } from '../types';
import { ItemImage } from './ItemImage';

interface ItemDetailModalProps {
  itemId: string;
  user: User | null;
  onClose: () => void;
  onSelectItem: (itemId: string) => void;
  onRequireAuth: () => void;
  onDataChanged: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function ItemDetailModal({
  itemId,
  user,
  onClose,
  onSelectItem,
  onRequireAuth,
  onDataChanged,
  onNotify,
}: ItemDetailModalProps) {
  const [item, setItem] = useState<ItemReport | null>(null);
  const [matches, setMatches] = useState<SmartMatchItem[]>([]);
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [claimDesc, setClaimDesc] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const loadDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getItemDetails(itemId);
      setItem(res.item);
      setMatches(res.matches);
      setClaims(res.claims);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load item details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId, user?.user_id]);

  const isOwner = Boolean(user && item && user.user_id === item.user_id);
  const isAdmin = user?.role === 'admin';
  const myExistingClaim = claims.find((c) => c.claimant_id === user?.user_id);

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setSubmittingClaim(true);
    try {
      await api.submitClaim({ item_id: item.item_id, claim_description: claimDesc });
      setClaimDesc('');
      onNotify('success', 'Ownership claim submitted. The reporter will review your details.');
      await loadDetails();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to submit claim.');
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleReviewClaim = async (claimId: string, decision: 'Approved' | 'Rejected') => {
    setActionBusy(true);
    try {
      await api.reviewClaim(claimId, decision);
      onNotify('success', `Claim ${decision.toLowerCase()} successfully.`);
      await loadDetails();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update claim.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkReturned = async () => {
    if (!item) return;
    setActionBusy(true);
    try {
      await api.markReturned(item.item_id);
      onNotify('success', 'Item marked as Returned. Listing updated across LostLink.');
      await loadDetails();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to mark item returned.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-xl animate-enter">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-slate-900 truncate">
            {item ? item.item_name : 'Item Report Details'}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading details...</div>
          ) : error || !item ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
              {error || 'Item not found.'}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-5">
                  <ItemImage
                    src={item.image_url}
                    alt={item.item_name}
                    category={item.category}
                    className="w-full h-64 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="md:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-slate-500">
                      <span
                        className={
                          item.item_type === 'Lost'
                            ? 'font-semibold text-rose-700'
                            : 'font-semibold text-blue-700'
                        }
                      >
                        {item.item_type} Item
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                    </div>
                    <span
                      className={`font-semibold px-2.5 py-1 rounded-md border ${
                        item.status === 'Returned'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : item.status === 'Approved'
                            ? 'bg-violet-50 text-violet-800 border-violet-200'
                            : item.status === 'Claim Pending'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      Status: {item.status}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">{item.description}</p>

                  {item.identifying_features && (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <p className="font-semibold text-slate-800">Identifying Features</p>
                      <p className="text-slate-600">{item.identifying_features}</p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 pt-1">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>{item.location}</span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>{item.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <UserIcon className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>Reported by {item.reporter_name || 'Community Member'}</span>
                    </div>
                  </div>

                  {/* Contact Privacy Gate */}
                  {item.reporter_contact ? (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                      <p className="font-semibold text-emerald-900 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-700" />
                        Verified Handover Contact Details
                      </p>
                      <div className="flex flex-wrap gap-4 text-emerald-800">
                        <span className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5" />
                          {item.reporter_contact.email}
                        </span>
                        <span className="flex items-center gap-1.5 tabular-nums">
                          <Phone className="w-3.5 h-3.5" />
                          {item.reporter_contact.phone}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span>
                        Reporter phone and email are protected and revealed only after a claim is
                        approved.
                      </span>
                    </div>
                  )}

                  {(isOwner || isAdmin) && item.status !== 'Returned' && (
                    <div className="pt-2">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleMarkReturned}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Mark Item as Returned
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Claim Submission or Review */}
              {!isOwner && item.status !== 'Returned' && item.status !== 'Approved' && (
                <div className="p-5 rounded-xl bg-blue-50/50 border border-blue-200 space-y-3">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Submit Ownership / Recovery Claim
                  </h3>
                  {!user ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-slate-600">
                        Sign in to submit ownership verification details for this item.
                      </p>
                      <button
                        type="button"
                        onClick={onRequireAuth}
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer shrink-0"
                      >
                        Sign In to Claim
                      </button>
                    </div>
                  ) : myExistingClaim ? (
                    <div className="p-3.5 rounded-lg bg-white border border-slate-200 text-xs space-y-1">
                      <p className="font-semibold text-slate-900">
                        Your Claim Status: {myExistingClaim.claim_status}
                      </p>
                      <p className="text-slate-600">{myExistingClaim.claim_description}</p>
                    </div>
                  ) : (
                    <form onSubmit={handleClaimSubmit} className="space-y-3">
                      <p className="text-xs text-slate-600">
                        Describe unique identifying details (serial number, contents, scratches,
                        passcode screen, or exact time lost/found) to verify ownership.
                      </p>
                      <textarea
                        rows={3}
                        required
                        minLength={15}
                        value={claimDesc}
                        onChange={(e) => setClaimDesc(e.target.value)}
                        placeholder="Provide specific proof of ownership..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="submit"
                        disabled={submittingClaim}
                        className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg cursor-pointer"
                      >
                        {submittingClaim ? 'Submitting claim...' : 'Submit Verification Claim'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Owner / Admin Claim Review Queue */}
              {(isOwner || isAdmin) && (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Submitted Claims ({claims.length})
                  </h3>
                  {claims.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No claims have been submitted for this listing yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {claims.map((claim) => (
                        <div
                          key={claim.claim_id}
                          className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-semibold text-slate-900">
                                {claim.claimant_name}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-semibold ${
                                  claim.claim_status === 'Approved'
                                    ? 'text-emerald-700'
                                    : claim.claim_status === 'Rejected'
                                      ? 'text-rose-700'
                                      : 'text-amber-700'
                                }`}
                              >
                                {claim.claim_status}
                              </span>
                            </div>
                            <p className="text-xs text-slate-700">{claim.claim_description}</p>
                            {claim.claimant_email && (
                              <p className="text-xs text-emerald-800 font-medium">
                                Verified Contact: {claim.claimant_email} · {claim.claimant_phone}
                              </p>
                            )}
                          </div>

                          {claim.claim_status === 'Pending' && (
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => handleReviewClaim(claim.claim_id, 'Approved')}
                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => handleReviewClaim(claim.claim_id, 'Rejected')}
                                className="px-3.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Possible Smart Matches for this item */}
              {matches.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <h3 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    Possible Smart Matches ({matches.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {matches.map((m) => (
                      <div
                        key={m.item.item_id}
                        className="p-3.5 rounded-xl bg-violet-50/60 border border-violet-200 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-violet-800 tabular-nums">
                              {m.score}% Match
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-600">{m.item.item_type}</span>
                          </div>
                          <p className="font-display text-sm font-semibold text-slate-900 truncate">
                            {m.item.item_name}
                          </p>
                          <p className="text-xs text-slate-600 truncate">{m.reasons.join(' · ')}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectItem(m.item.item_id)}
                          className="px-3 py-1.5 text-xs font-semibold text-violet-800 bg-white hover:bg-violet-100 border border-violet-200 rounded-lg cursor-pointer shrink-0"
                        >
                          Inspect
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

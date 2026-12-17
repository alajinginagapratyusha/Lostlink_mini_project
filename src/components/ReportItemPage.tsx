import { useState } from 'react';
import { ArrowRight, CheckCircle2, ImagePlus, Sparkles, Upload } from 'lucide-react';
import { api } from '../api';
import {
  ITEM_CATEGORIES,
  type ItemReport,
  type ItemType,
  type SmartMatchItem,
  type User,
} from '../types';

interface ReportItemPageProps {
  user: User | null;
  initialType: ItemType;
  editingItem?: ItemReport | null;
  onRequireAuth: () => void;
  onSaved: (item: ItemReport, isEdit: boolean) => void;
  onSelectItem: (itemId: string) => void;
}

export function ReportItemPage({
  user,
  initialType,
  editingItem,
  onRequireAuth,
  onSaved,
  onSelectItem,
}: ReportItemPageProps) {
  const [itemType, setItemType] = useState<ItemType>(editingItem?.item_type ?? initialType);
  const [itemName, setItemName] = useState(editingItem?.item_name ?? '');
  const [category, setCategory] = useState(editingItem?.category ?? 'Electronics');
  const [description, setDescription] = useState(editingItem?.description ?? '');
  const [date, setDate] = useState(
    editingItem?.date ?? new Date().toISOString().slice(0, 10)
  );
  const [location, setLocation] = useState(editingItem?.location ?? '');
  const [identifyingFeatures, setIdentifyingFeatures] = useState(
    editingItem?.identifying_features ?? ''
  );
  const [imageUrl, setImageUrl] = useState(editingItem?.image_url ?? '');

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    item: ItemReport;
    matches: SmartMatchItem[];
  } | null>(null);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14 animate-enter">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Sign in to Report an Item
          </h1>
          <p className="text-sm text-slate-600">
            Creating a Lost or Found report requires an account so we can notify you of smart
            matches and incoming claims while keeping your contact details private.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
          >
            Sign In or Register
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      setError('Invalid file type. Please upload a JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      const res = await api.uploadImage(file);
      setImageUrl(res.image_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (editingItem) {
        const res = await api.updateItem(editingItem.item_id, {
          item_name: itemName,
          category,
          description,
          date,
          location,
          image_url: imageUrl,
          identifying_features: identifyingFeatures,
        });
        onSaved(res.item, true);
      } else {
        const res = await api.createItem({
          item_name: itemName,
          category,
          description,
          item_type: itemType,
          date,
          location,
          image_url: imageUrl,
          identifying_features: identifyingFeatures,
        });
        setCreatedResult(res);
        onSaved(res.item, false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdResult) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6 animate-enter">
        <div className="bg-white border border-emerald-200 rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                {createdResult.item.item_type} Item Report Published
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                &ldquo;{createdResult.item.item_name}&rdquo; has been saved to the LostLink
                database and scanned against opposite-type reports.
              </p>
            </div>
          </div>

          {createdResult.matches.length > 0 ? (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-violet-800">
                <Sparkles className="w-4 h-4 text-violet-600" />
                <span>
                  Possible Match Notification: {createdResult.matches.length} potential match(es)
                  found!
                </span>
              </div>
              <div className="space-y-3">
                {createdResult.matches.map((m) => (
                  <div
                    key={m.item.item_id}
                    className="p-4 rounded-xl bg-violet-50/70 border border-violet-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="font-mono font-semibold text-violet-800 tabular-nums">
                          {m.score}% Match
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{m.item.item_type}</span>
                        <span aria-hidden="true">·</span>
                        <span>{m.item.location}</span>
                      </div>
                      <p className="font-display font-semibold text-slate-900">
                        {m.item.item_name}
                      </p>
                      <p className="text-xs text-slate-600">{m.reasons.join(' · ')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectItem(m.item.item_id)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Inspect &amp; Claim
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-600 pt-2 border-t border-slate-100">
              No immediate matches exceeded the threshold yet. We will notify you automatically when
              a matching report is submitted.
            </p>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onSelectItem(createdResult.item.item_id)}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
            >
              View Your Listing
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatedResult(null);
                setItemName('');
                setDescription('');
                setLocation('');
                setIdentifyingFeatures('');
                setImageUrl('');
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Submit Another Report
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-enter">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              {editingItem
                ? `Edit ${editingItem.item_type} Item Report`
                : `Report ${itemType} Item`}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Provide accurate details to maximize Smart Matching accuracy.
            </p>
          </div>

          {!editingItem && (
            <div className="inline-flex p-1 bg-slate-100 rounded-xl self-start">
              {(['Lost', 'Found'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setItemType(t)}
                  className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    itemType === t
                      ? t === 'Lost'
                        ? 'bg-white text-rose-700 shadow-xs'
                        : 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t} Item
                </button>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Item Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g., Silver MacBook Air M2 or Student ID Card"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Item Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Date {itemType}
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Location {itemType}
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Central Library 2nd Floor"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Detailed Description
            </label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe color, brand, size, and context around where it was lost or found..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Additional Identifying Features
            </label>
            <input
              type="text"
              value={identifyingFeatures}
              onChange={(e) => setIdentifyingFeatures(e.target.value)}
              placeholder="e.g., Sticker on bottom, scratch near hinge, engraved initials"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Image Upload */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Upload Item Image (JPEG, PNG, WebP, GIF · max 5 MB)
            </label>
            <div className="border border-dashed border-slate-300 rounded-xl p-4 bg-slate-50 flex flex-col sm:flex-row items-center gap-4">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Uploaded item preview"
                  referrerPolicy="no-referrer"
                  className="w-28 h-20 object-cover rounded-lg border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-28 h-20 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <ImagePlus className="w-6 h-6 text-slate-400" />
                </div>
              )}

              <div className="flex-1 text-center sm:text-left space-y-2">
                <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 rounded-lg cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Uploading image...' : imageUrl ? 'Replace Image' : 'Choose Image File'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleFileChange}
                    disabled={uploading}
                    className="sr-only"
                  />
                </label>
                <p className="text-xs text-slate-500">
                  {imageUrl ? 'Image verified and stored securely.' : 'Optional, but photos improve claim confidence.'}
                </p>
              </div>

              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || uploading}
            className="w-full py-3 px-5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
          >
            {submitting
              ? 'Saving report...'
              : editingItem
                ? 'Save Report Changes'
                : `Submit ${itemType} Item Report`}
          </button>
        </form>
      </div>
    </div>
  );
}

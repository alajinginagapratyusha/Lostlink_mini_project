import { useEffect, useState } from 'react';
import { ArrowLeftRight, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { SmartMatchPair, User } from '../types';
import { ItemImage } from './ItemImage';

interface SmartMatchesPageProps {
  user: User | null;
  onSelectItem: (itemId: string) => void;
}

export function SmartMatchesPage({ user, onSelectItem }: SmartMatchesPageProps) {
  const [scope, setScope] = useState<'all' | 'mine'>('all');
  const [matches, setMatches] = useState<SmartMatchPair[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getSmartMatches(scope === 'mine' && Boolean(user))
      .then((res) => setMatches(res.matches))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to compute matches.'))
      .finally(() => setLoading(false));
  }, [scope, user]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Smart Matching System
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Compares active Lost and Found reports across item name (35%), category (20%),
            description keywords (25%), location (12%), and date proximity (8%).
          </p>
        </div>

        {user && (
          <div className="inline-flex p-1 bg-slate-100 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'all'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Active Pairs
            </button>
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'mine'
                  ? 'bg-white text-violet-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Report Matches
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-44 bg-white border border-slate-200 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-violet-600 mx-auto" />
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No matching pairs found for this filter
          </h2>
          <p className="text-sm text-slate-600">
            {scope === 'mine'
              ? 'Submit a Lost or Found report to automatically compare against existing records.'
              : 'New reports are compared automatically as soon as they are published.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((pair) => (
            <div
              key={pair.pairId}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 hover:border-violet-300 transition-colors"
            >
              {/* Match Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm font-bold text-violet-800 bg-violet-100 px-3 py-1 rounded-lg tabular-nums">
                    {pair.score}% Match Score
                  </span>
                  <span className="text-xs text-slate-600">
                    {pair.reasons.join(' · ')}
                  </span>
                </div>
                <div className="w-full sm:w-44 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-violet-600 rounded-full"
                    style={{ width: `${pair.score}%` }}
                  />
                </div>
              </div>

              {/* Side-by-side comparison */}
              <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-center">
                {/* Lost Item */}
                <div className="lg:col-span-5 flex gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <ItemImage
                    src={pair.lostItem.image_url}
                    alt={pair.lostItem.item_name}
                    category={pair.lostItem.category}
                    className="w-24 h-24 rounded-lg shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-xs text-slate-500 flex items-center gap-1.5">
                      <span className="font-semibold text-rose-700">Lost</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{pair.lostItem.date}</span>
                    </div>
                    <h2 className="font-display font-semibold text-slate-900 truncate">
                      {pair.lostItem.item_name}
                    </h2>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {pair.lostItem.location} — {pair.lostItem.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectItem(pair.lostItem.item_id)}
                      className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer pt-1"
                    >
                      View Lost Report
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-1 flex justify-center">
                  <div className="w-9 h-9 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center">
                    <ArrowLeftRight className="w-4 h-4" />
                  </div>
                </div>

                {/* Found Item */}
                <div className="lg:col-span-5 flex gap-4 p-4 rounded-xl bg-blue-50/40 border border-blue-200/80">
                  <ItemImage
                    src={pair.foundItem.image_url}
                    alt={pair.foundItem.item_name}
                    category={pair.foundItem.category}
                    className="w-24 h-24 rounded-lg shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-xs text-slate-500 flex items-center gap-1.5">
                      <span className="font-semibold text-blue-700">Found</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{pair.foundItem.date}</span>
                    </div>
                    <h2 className="font-display font-semibold text-slate-900 truncate">
                      {pair.foundItem.item_name}
                    </h2>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {pair.foundItem.location} — {pair.foundItem.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectItem(pair.foundItem.item_id)}
                      className="text-xs font-semibold text-violet-700 hover:underline cursor-pointer pt-1"
                    >
                      View &amp; Initiate Claim
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

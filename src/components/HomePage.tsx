import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Mail,
  MapPin,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api } from '../api';
import type { ItemReport, ItemType, PageRoute, PlatformStats } from '../types';
import { ItemImage } from './ItemImage';

interface HomePageProps {
  stats: PlatformStats | null;
  recentItems: ItemReport[];
  onNavigate: (page: PageRoute) => void;
  onStartReport: (type: ItemType) => void;
  onSelectItem: (itemId: string) => void;
}

export function HomePage({
  stats,
  recentItems,
  onNavigate,
  onStartReport,
  onSelectItem,
}: HomePageProps) {
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFeedback(null);
    setContactSending(true);
    try {
      await api.sendContact({
        name: contactName,
        email: contactEmail,
        subject: contactSubject,
        message: contactMessage,
      });
      setContactFeedback({
        type: 'success',
        text: 'Thank you for reaching out. Your inquiry has been recorded for the LostLink team.',
      });
      setContactName('');
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      setContactFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send message.',
      });
    } finally {
      setContactSending(false);
    }
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-4">
                <p className="text-sm font-semibold text-violet-700 tracking-wide">
                  LOSTLINK Smart Recovery Network
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-slate-900 leading-[1.12]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
                >
                  Lost Something? Found Something? Let&apos;s Reunite!
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  A centralized lost and found platform connecting owners and finders through
                  intelligent similarity matching, verified ownership claims, and privacy-protected
                  handovers.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onStartReport('Lost')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all shadow-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  Report Lost Item
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onStartReport('Found')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-violet-800 bg-violet-100/80 hover:bg-violet-200/80 border border-violet-200 rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  Report Found Item
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('browse')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Search className="w-4 h-4 text-slate-500" />
                  Browse Items
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_lostlink_campus_1797518647082.jpg"
                  alt="LostLink Student Union Lost and Found Desk"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-6">
                  <p className="text-sm font-medium text-white">
                    Verified campus &amp; community handover tracking with private contact shielding
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Live Statistics Strip */}
          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Total Lost Items</p>
              <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats ? stats.totalLost : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Reported across all categories</p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Total Found Items</p>
              <p className="mt-2 font-display text-3xl font-bold text-blue-700 tabular-nums">
                {stats ? stats.totalFound : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Logged by community finders</p>
            </div>
            <div className="bg-violet-50/70 border border-violet-200/80 rounded-xl p-5">
              <p className="text-xs font-medium text-violet-700">Successfully Returned</p>
              <p className="mt-2 font-display text-3xl font-bold text-violet-900 tabular-nums">
                {stats ? stats.totalReturned : '—'}
              </p>
              <p className="mt-1 text-xs text-violet-700/80">Verified owner reunions</p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Active Smart Matches</p>
              <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {stats ? stats.activeMatches : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500">High-confidence Lost/Found pairs</p>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Reports */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Recent Lost &amp; Found Listings
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Live database reports available for smart matching and verified claims.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('browse')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            Explore all listings
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {recentItems.slice(0, 4).map((item) => (
            <article
              key={item.item_id}
              className="group bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-blue-300 transition-all duration-200 hover:-translate-y-0.5"
            >
              <ItemImage
                src={item.image_url}
                alt={item.item_name}
                category={item.category}
                className="w-full h-44"
              />
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span
                      className={
                        item.item_type === 'Lost'
                          ? 'font-semibold text-rose-700'
                          : 'font-semibold text-blue-700'
                      }
                    >
                      {item.item_type}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.date}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 line-clamp-1">
                    {item.item_name}
                  </h3>
                  <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 truncate flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{item.location}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectItem(item.item_id)}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View Details
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* About Us & How LostLink Works */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 lg:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-sm font-semibold text-violet-700">About LOSTLINK</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Structured recovery built for campuses and communities
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Developed as a Computer Science &amp; Engineering smart management platform, LOSTLINK
                replaces fragmented bulletin boards and chat groups with a unified database, automated
                5-factor matching, and audited claim verification.
              </p>
              <div className="pt-2 space-y-2.5 text-sm text-slate-700">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Private phone and email remain hidden until a claim is approved</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-violet-600 shrink-0" />
                  <span>Automatic match alerts trigger immediately when reports align</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Full lifecycle tracking from Available to Returned</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="font-mono text-xs font-semibold text-blue-700">01. Report Item</p>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Structured Lost or Found Intake
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Log category, date, campus or city location, photos, and hidden identifying
                  features in seconds.
                </p>
              </div>
              <div className="p-6 rounded-xl bg-violet-50/60 border border-violet-200/80 space-y-2">
                <p className="font-mono text-xs font-semibold text-violet-700">02. Smart Matching</p>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Weighted Similarity Scoring
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Compares item name, category, description keywords, location, and date proximity
                  to surface high-confidence pairs.
                </p>
              </div>
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="font-mono text-xs font-semibold text-blue-700">03. Verify Ownership</p>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Protected Claim Review
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Claimants submit proof of ownership before the finder or administrator approves
                  contact exchange.
                </p>
              </div>
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="font-mono text-xs font-semibold text-blue-700">04. Confirm Return</p>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Transparent Recovery Closure
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Once handed over, status updates to Returned across public listings, dashboards,
                  and analytics.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-gradient-to-br from-blue-600 via-blue-700 to-violet-700 rounded-2xl p-8 lg:p-12 text-white">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-sm font-semibold text-violet-200">Contact &amp; Support</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Need help with a recovered item or campus desk?
            </h2>
            <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
              Send a message directly to the LostLink moderation team for urgent high-value items,
              duplicate report flags, or campus desk handoffs.
            </p>
            <div className="pt-4 space-y-3 text-sm text-blue-100">
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-violet-200 shrink-0" />
                <span>helpdesk@lostlink.campus.edu</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-violet-200 shrink-0" />
                <span>Student Union Ground Floor, Lost &amp; Found Desk</span>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="lg:col-span-7 bg-white text-slate-900 rounded-xl p-6 sm:p-8 space-y-4"
          >
            {contactFeedback && (
              <div
                className={`p-3.5 rounded-lg text-sm font-medium border ${
                  contactFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {contactFeedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@campus.edu"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Subject</label>
              <input
                type="text"
                required
                value={contactSubject}
                onChange={(e) => setContactSubject(e.target.value)}
                placeholder="Urgent handover or support question"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Message</label>
              <textarea
                rows={3}
                required
                minLength={10}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Describe how we can assist you..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={contactSending}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {contactSending ? 'Sending...' : 'Send Inquiry'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

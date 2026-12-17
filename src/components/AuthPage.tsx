import { useEffect, useState } from 'react';
import { Check, Lock, Shield, UserPlus } from 'lucide-react';
import { api } from '../api';
import type { User } from '../types';

interface AuthPageProps {
  onAuthSuccess: (token: string, user: User, message: string) => void;
}

type AuthTab = 'login' | 'register' | 'admin';

export function AuthPage({ onAuthSuccess }: AuthPageProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  // Admin state
  const [adminStatus, setAdminStatus] = useState<{
    adminExists: boolean;
    envPasscodeConfigured: boolean;
  } | null>(null);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');

  useEffect(() => {
    api
      .getAdminStatus()
      .then(setAdminStatus)
      .catch(() => setAdminStatus({ adminExists: false, envPasscodeConfigured: false }));
  }, []);

  const passwordRules = [
    { ok: regPassword.length >= 8, label: 'At least 8 characters' },
    { ok: /[A-Z]/.test(regPassword), label: 'One uppercase letter' },
    { ok: /[a-z]/.test(regPassword), label: 'One lowercase letter' },
    { ok: /\d/.test(regPassword), label: 'One number' },
  ];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login({ email: loginEmail, password: loginPassword });
      onAuthSuccess(res.token, res.user, `Welcome back, ${res.user.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (regPassword !== regConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.register({
        name: regName,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
      });
      onAuthSuccess(res.token, res.user, `Account created. Welcome to LOSTLINK, ${res.user.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (adminStatus?.envPasscodeConfigured) {
        const res = await api.adminPasscodeLogin({
          email: adminEmail,
          passcode: adminPasscode,
          name: adminName || 'LostLink Administrator',
        });
        onAuthSuccess(res.token, res.user, 'Signed in with Administrator access.');
      } else if (!adminStatus?.adminExists) {
        const res = await api.adminSetup({
          name: adminName,
          email: adminEmail,
          phone: adminPhone,
          password: adminPassword,
        });
        onAuthSuccess(res.token, res.user, 'Administrator account configured and signed in.');
      } else {
        const res = await api.login({ email: adminEmail, password: adminPassword });
        if (res.user.role !== 'admin') {
          setError('This account does not have administrator privileges.');
          setLoading(false);
          return;
        }
        onAuthSuccess(res.token, res.user, 'Signed in as Administrator.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Administrator authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-12 animate-enter">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Access Your LOSTLINK Account
          </h1>
          <p className="text-sm text-slate-600">
            Sign in to report lost or found items, receive match alerts, and manage claims.
          </p>
        </div>

        {/* Segmented Auth Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'login'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError(null);
            }}
            className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'register'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('admin');
              setError(null);
            }}
            className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'admin'
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Admin Access
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
            {error}
          </div>
        )}

        {tab === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
              <span>Sample community student account for quick evaluation:</span>
              <button
                type="button"
                onClick={() => {
                  setLoginEmail('aarav.sharma@campus.edu');
                  setLoginPassword('Student#2026');
                }}
                className="font-semibold text-blue-700 hover:text-blue-900 underline cursor-pointer text-left sm:text-right"
              >
                Fill Aarav&apos;s credentials
              </button>
            </div>
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g., Priya Kulkarni"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="priya@campus.edu"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create strong password"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  value={regConfirm}
                  onChange={(e) => setRegConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 rounded-lg border border-slate-200">
              {passwordRules.map((rule) => (
                <div
                  key={rule.label}
                  className={`flex items-center gap-1.5 text-xs ${
                    rule.ok ? 'text-emerald-700 font-medium' : 'text-slate-500'
                  }`}
                >
                  <Check className={`w-3.5 h-3.5 ${rule.ok ? 'opacity-100' : 'opacity-30'}`} />
                  <span>{rule.label}</span>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>
        )}

        {tab === 'admin' && (
          <form onSubmit={handleAdminSubmit} className="space-y-4">
            <div className="p-3.5 rounded-lg bg-violet-50 border border-violet-200 text-xs text-violet-900 leading-relaxed">
              {adminStatus?.envPasscodeConfigured
                ? 'Server ADMIN_PASSCODE is active. Enter your full name, a valid email address (e.g. admin@campus.edu), and the secret passcode value you saved for ADMIN_PASSCODE.'
                : !adminStatus?.adminExists
                  ? 'First-Run Admin Setup: No administrator account has been claimed yet. Complete this form to create the primary administrator account.'
                  : 'Sign in with your registered administrator email and password.'}
            </div>

            {(adminStatus?.envPasscodeConfigured || !adminStatus?.adminExists) && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Administrator Name (your display name)
                </label>
                <input
                  type="text"
                  required={!adminStatus?.envPasscodeConfigured && !adminStatus?.adminExists}
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="e.g., Pratyusha (LostLink Admin)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Administrator Email
              </label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="e.g., admin@campus.edu or yourname@gmail.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>

            {!adminStatus?.envPasscodeConfigured && !adminStatus?.adminExists && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  placeholder="+91 98765 00001"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
            )}

            {adminStatus?.envPasscodeConfigured ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Server Admin Passcode (the secret value set in ADMIN_PASSCODE)
                </label>
                <input
                  type="password"
                  required
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  placeholder="Enter the secret value of ADMIN_PASSCODE"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {!adminStatus?.adminExists ? 'Choose Admin Password (8+ chars, upper/lower/number)' : 'Admin Password'}
                </label>
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <Shield className="w-4 h-4" />
              {loading
                ? 'Verifying...'
                : !adminStatus?.envPasscodeConfigured && !adminStatus?.adminExists
                  ? 'Claim Administrator Access'
                  : 'Sign In to Admin Console'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { User, Lock, Sparkles, ShieldAlert, LogOut, Info } from 'lucide-react';
import { GlassCard } from '@/components/ui/glass-card';
import { GlassInput } from '@/components/ui/glass-input';
import { GlassButton } from '@/components/ui/glass-button';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { useAuth } from '@/lib/auth-context';
import { useTranslation } from '@/i18n';
import { GoogleAccountChooserModal } from '@/components/google-account-chooser-modal';
import { GoogleSignInButton } from '@/components/google-sign-in-button';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: isAuthLoading, refreshUser, loginWithGoogle, logout } = useAuth();
  const { dict, locale } = useTranslation();

  const clientId = searchParams.get('client_id');
  const returnUrl = searchParams.get('returnUrl') || '/';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isGoogleChooserOpen, setIsGoogleChooserOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  const [isClientDev, setIsClientDev] = useState(false);

  useEffect(() => {
    setIsClientDev(
      process.env.NODE_ENV !== 'production' &&
        typeof window !== 'undefined' &&
        (window.location.hostname === 'localhost' ||
          window.location.hostname === '127.0.0.1' ||
          window.location.hostname.endsWith('.local')),
    );
  }, []);

  // Auto-redirect if already logged in as Admin
  useEffect(() => {
    if (!isAuthLoading && user && user.role === 'ADMIN' && !clientId) {
      router.replace(returnUrl);
    }
  }, [isAuthLoading, user, clientId, returnUrl, router]);

  const handleAuthSuccess = async (authUser: { role: string; username: string }) => {
    // Direct access to Central Gateway Control Plane requires ADMIN role
    if (authUser.role !== 'ADMIN') {
      setError(
        dict.auth.no_admin_role_desc
          .replace('{username}', authUser.username)
          .replace('{role}', authUser.role),
      );
      return;
    }

    await refreshUser();
    router.push(returnUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);
    setIsLoading(true);

    try {
      const res = await fetch('/api/proxy/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password, rememberMe }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Login failed. Please verify your credentials.');
      }

      await handleAuthSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSuccess = async (credential: string) => {
    setError(null);
    setInfoNotice(null);
    setIsGoogleLoading(true);
    try {
      const gRes = await loginWithGoogle({ credential });
      await handleAuthSuccess(gRes.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.auth.google_fail);
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSelectAccount = async (account: {
    username: string;
    email: string;
    name: string;
    isFromDb?: boolean;
  }) => {
    setError(null);
    setInfoNotice(null);
    setIsGoogleLoading(true);

    try {
      const res = await fetch('/api/proxy/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: account.username,
          password: '',
          devBypass: true,
          rememberMe: true,
        }),
      });

      const data = await res.json();
      if (res.ok && data.user) {
        setIsGoogleChooserOpen(false);
        await handleAuthSuccess(data.user);
        return;
      }

      if (account.isFromDb || res.status === 403) {
        setIsGoogleChooserOpen(false);
        throw new Error(data.message || dict.auth.google_fail);
      }

      // Custom local-dev test account creation via dev Google SSO
      const gRes = await loginWithGoogle({
        email: account.email.trim(),
        name: account.name,
        googleId: `google_${Date.now()}`,
      });

      setIsGoogleChooserOpen(false);
      await handleAuthSuccess(gRes.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.auth.google_fail);
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-[420px]">
        {/* Language Switcher Bar */}
        <div className="mb-4 flex items-center justify-between">
          {clientId ? (
            <div className="flex items-center gap-2 rounded-full border border-purple-400/30 bg-white/10 px-3.5 py-1 text-xs text-purple-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-purple-300" />
              <span>{dict.auth.sso_scope_banner.replace('{client}', clientId)}</span>
            </div>
          ) : (
            <div />
          )}
          <LanguageSwitcher variant="toggle" />
        </div>

        <GlassCard className="p-8 sm:p-10 shadow-[0_12px_45px_rgba(88,28,135,0.4)]">
          {/* Header */}
          <div className="mb-6 text-center">
            <h1 className="text-3xl font-bold tracking-tight text-white drop-shadow-sm">
              {dict.auth.title}
            </h1>
            <p className="mt-2 text-xs text-violet-200/80">
              {clientId ? dict.auth.subtitle_sso : dict.auth.subtitle_admin}
            </p>
          </div>

          {/* Current User Warning if logged in without admin role */}
          {user && user.role !== 'ADMIN' && (
            <div className="mb-6 rounded-2xl border border-amber-500/40 bg-amber-500/15 p-3.5 text-center text-xs text-amber-200 backdrop-blur-sm">
              <div className="flex items-center justify-center gap-1.5 font-semibold text-amber-300 mb-1">
                <ShieldAlert className="h-4 w-4" />
                <span>{dict.auth.no_admin_role}</span>
              </div>
              <p className="leading-relaxed">
                {dict.auth.no_admin_role_desc
                  .replace('{username}', user.username)
                  .replace('{role}', user.role)}
              </p>
              <button
                type="button"
                onClick={() => logout()}
                className="mt-2 inline-flex items-center gap-1 font-semibold text-white underline hover:text-amber-200"
              >
                <LogOut className="h-3 w-3" /> {dict.auth.logout_account}
              </button>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3 text-center text-xs font-medium text-rose-200 backdrop-blur-sm">
              {error}
            </div>
          )}

          {/* Info Notice (e.g., Forgot password guidance) */}
          {infoNotice && (
            <div className="mb-5 flex items-center justify-center gap-2 rounded-2xl border border-purple-400/35 bg-purple-500/15 p-3 text-center text-xs font-medium text-violet-100 backdrop-blur-sm">
              <Info className="h-4 w-4 shrink-0 text-purple-300" />
              <span>{infoNotice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username Input */}
            <GlassInput
              type="text"
              placeholder={dict.auth.field_username_email}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              icon={<User className="h-5 w-5 text-white/70" />}
              iconPosition="right"
              required
              autoComplete="username"
            />

            {/* Password Input */}
            <GlassInput
              type="password"
              placeholder={dict.auth.field_password}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={<Lock className="h-5 w-5 text-white/70" />}
              iconPosition="right"
              required
              autoComplete="current-password"
            />

            {/* Remember Me & Forgot Password Row */}
            <div className="flex items-center justify-between text-xs text-white/90 px-1 pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-white/30 bg-white/15 accent-purple-500 focus:ring-0 focus:ring-offset-0"
                />
                <span className="font-medium text-white/80 hover:text-white transition-colors">
                  {dict.auth.remember_me}
                </span>
              </label>

              <button
                type="button"
                onClick={() => setInfoNotice(dict.auth.forgot_password_contact)}
                className="font-medium text-white/80 hover:text-white hover:underline transition-colors cursor-pointer"
              >
                {dict.auth.forgot_password}
              </button>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <GlassButton
                type="submit"
                variant="primary"
                isLoading={isLoading}
                loadingText={dict.auth.signing_in}
                className="w-full text-base py-3.5"
              >
                {dict.auth.sign_in_btn}
              </GlassButton>
            </div>
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="flex-1 border-t border-white/15" />
            <span className="font-mono text-xs text-violet-300/75">{dict.common.or}</span>
            <div className="flex-1 border-t border-white/15" />
          </div>

          {/* Google Sign-in Option */}
          <GoogleSignInButton
            onSuccess={handleGoogleSuccess}
            onError={(err) => setError(err)}
            disabled={isLoading || isGoogleLoading}
            locale={locale}
            isClientDev={isClientDev}
            onDevChooserClick={() => setIsGoogleChooserOpen(true)}
          />

          {/* Register Link */}
          <div className="mt-6 text-center text-xs text-white/80">
            {dict.auth.no_account}{' '}
            <Link
              href={clientId ? `/register?client_id=${encodeURIComponent(clientId)}` : '/register'}
              className="font-bold text-white hover:underline transition-colors"
            >
              {dict.auth.register_link}
            </Link>
          </div>
        </GlassCard>
      </div>

      {isClientDev && (
        <GoogleAccountChooserModal
          isOpen={isGoogleChooserOpen}
          onClose={() => setIsGoogleChooserOpen(false)}
          onSelectAccount={handleSelectAccount}
          appName={clientId === 'firstlight' ? 'Firstlight' : 'Central Gateway'}
        />
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

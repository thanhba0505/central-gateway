'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Users,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Check,
  RotateCcw,
  Save,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { GlassCard } from '@/components/ui/glass-card';
import { GlassSelect } from '@/components/ui/glass-select';
import { api, UserItem } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useTranslation } from '@/i18n';

interface UserDraft {
  role: 'ADMIN' | 'USER';
  isActive: boolean;
}

export default function UsersManagementPage() {
  const { user: currentAdmin } = useAuth();
  const { dict } = useTranslation();

  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);

  const [drafts, setDrafts] = useState<Record<string, UserDraft>>({});
  const [savingUserIds, setSavingUserIds] = useState<Set<string>>(new Set());
  const [savingAll, setSavingAll] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = useCallback(
    (type: 'success' | 'error', message: string, durationMs = 3500) => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
      setNotice({ type, message });
      noticeTimerRef.current = setTimeout(() => {
        setNotice(null);
      }, durationMs);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const res = await api.getUsers({
        page,
        limit: 15,
        search: search.trim() || undefined,
        role: roleFilter,
      });
      setUsers(res.data);
      setTotalPages(res.totalPages || 1);
      setTotalUsers(res.total);
      setDrafts({});
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : dict.users.load_error;
      showNotice('error', msg, 5000);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, search, roleFilter, dict.users.load_error, showNotice]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleRefresh = () => {
    setRefreshing(true);
    void loadUsers();
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadUsers();
  };

  const handleClearFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setPage(1);
  };

  const handleDraftStatusChange = (targetUser: UserItem) => {
    if (currentAdmin && targetUser.id === currentAdmin.id) {
      showNotice('error', dict.users.self_warning, 4000);
      return;
    }

    const currentDraft = drafts[targetUser.id] ?? {
      role: targetUser.role,
      isActive: targetUser.isActive,
    };

    const nextStatus = !currentDraft.isActive;

    if (nextStatus === targetUser.isActive && currentDraft.role === targetUser.role) {
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[targetUser.id];
        return next;
      });
    } else {
      setDrafts((prev) => ({
        ...prev,
        [targetUser.id]: {
          ...currentDraft,
          isActive: nextStatus,
        },
      }));
    }
  };

  const handleDraftRoleChange = (targetUser: UserItem, nextRole: 'ADMIN' | 'USER') => {
    if (currentAdmin && targetUser.id === currentAdmin.id && nextRole !== 'ADMIN') {
      showNotice('error', dict.users.self_warning, 4000);
      return;
    }

    const currentDraft = drafts[targetUser.id] ?? {
      role: targetUser.role,
      isActive: targetUser.isActive,
    };

    if (nextRole === targetUser.role && currentDraft.isActive === targetUser.isActive) {
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[targetUser.id];
        return next;
      });
    } else {
      setDrafts((prev) => ({
        ...prev,
        [targetUser.id]: {
          ...currentDraft,
          role: nextRole,
        },
      }));
    }
  };

  const handleCancelRowEdit = (userId: string) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[userId];
      return next;
    });
  };

  const handleCancelAll = () => {
    setDrafts({});
  };

  const handleSaveUser = async (targetUser: UserItem) => {
    const draft = drafts[targetUser.id];
    if (!draft) return;

    setSavingUserIds((prev) => new Set(prev).add(targetUser.id));

    try {
      const promises: Promise<unknown>[] = [];

      if (draft.role !== targetUser.role) {
        promises.push(api.updateUserRole(targetUser.id, draft.role));
      }

      if (draft.isActive !== targetUser.isActive) {
        promises.push(api.updateUserStatus(targetUser.id, draft.isActive));
      }

      await Promise.all(promises);

      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id ? { ...u, role: draft.role, isActive: draft.isActive } : u,
        ),
      );

      setDrafts((prev) => {
        const next = { ...prev };
        delete next[targetUser.id];
        return next;
      });

      showNotice('success', dict.users.update_success, 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : dict.users.update_failed;
      showNotice('error', msg, 4000);
    } finally {
      setSavingUserIds((prev) => {
        const next = new Set(prev);
        next.delete(targetUser.id);
        return next;
      });
    }
  };

  const handleSaveAll = async () => {
    const dirtyUserIds = Object.keys(drafts);
    if (dirtyUserIds.length === 0) return;

    setSavingAll(true);

    try {
      const tasks = dirtyUserIds.map(async (userId) => {
        const draft = drafts[userId];
        const targetUser = users.find((u) => u.id === userId);
        if (!draft || !targetUser) return;

        const promises: Promise<unknown>[] = [];
        if (draft.role !== targetUser.role) {
          promises.push(api.updateUserRole(userId, draft.role));
        }
        if (draft.isActive !== targetUser.isActive) {
          promises.push(api.updateUserStatus(userId, draft.isActive));
        }
        await Promise.all(promises);
      });

      await Promise.all(tasks);

      setUsers((prev) =>
        prev.map((u) => {
          const draft = drafts[u.id];
          return draft ? { ...u, role: draft.role, isActive: draft.isActive } : u;
        }),
      );

      setDrafts({});
      showNotice('success', dict.users.update_success, 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : dict.users.update_failed;
      showNotice('error', msg, 4000);
    } finally {
      setSavingAll(false);
    }
  };

  const unsavedCount = Object.keys(drafts).length;
  const hasActiveFilters = Boolean(search.trim()) || roleFilter !== 'all';

  const roleFilterOptions = useMemo(
    () => [
      { value: 'all', label: dict.users.all_roles },
      { value: 'ADMIN', label: 'ADMIN', icon: <Shield className="h-3.5 w-3.5 text-purple-300" /> },
      { value: 'USER', label: 'USER', icon: <UserIcon className="h-3.5 w-3.5 text-violet-300" /> },
    ],
    [dict],
  );

  const rowRoleOptions = useMemo(
    () => [
      { value: 'USER', label: 'USER', icon: <UserIcon className="h-3 w-3 text-violet-300" /> },
      { value: 'ADMIN', label: 'ADMIN', icon: <Shield className="h-3 w-3 text-purple-300" /> },
    ],
    [],
  );

  const paginationText = dict.users.pagination_summary
    .replace('{total}', String(totalUsers))
    .replace('{page}', String(page))
    .replace('{totalPages}', String(totalPages));

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      {/* Page Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
            {dict.users.title}
          </h1>
          <p className="mt-1 text-sm text-violet-200/70">{dict.users.subtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white shadow-sm backdrop-blur-md transition-all hover:bg-white/15 active:scale-[0.98] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{dict.common.refresh}</span>
          </button>
        </div>
      </div>

      {/* Unsaved Changes Banner */}
      <div
        className={`grid transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          unsavedCount > 0
            ? 'grid-rows-[1fr] opacity-100 mb-6 scale-100'
            : 'grid-rows-[0fr] opacity-0 mb-0 scale-[0.98] pointer-events-none'
        }`}
      >
        <div className="overflow-hidden min-h-0">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 to-purple-500/15 p-4 text-xs font-medium shadow-lg backdrop-blur-xl">
            <div className="flex items-center gap-2.5 text-amber-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>{dict.users.unsaved_changes.replace('{count}', String(unsavedCount))}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancelAll}
                disabled={savingAll}
                className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-all cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{dict.users.cancel}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSaveAll()}
                disabled={savingAll}
                className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-purple-500 to-indigo-500 px-4 py-1.5 text-xs font-bold text-white shadow-[0_0_15px_rgba(168,85,247,0.4)] hover:brightness-110 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                {savingAll ? (
                  <RefreshCw className="h-3 w-3 animate-spin" />
                ) : (
                  <Save className="h-3 w-3" />
                )}
                <span>{savingAll ? dict.users.saving : dict.users.save_all}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Notice Banner */}
      <div
        className={`grid transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          notice
            ? 'grid-rows-[1fr] opacity-100 mb-6 scale-100'
            : 'grid-rows-[0fr] opacity-0 mb-0 scale-[0.98] pointer-events-none'
        }`}
      >
        <div className="overflow-hidden min-h-0">
          {notice && (
            <div
              className={`flex items-center justify-between gap-2 rounded-2xl border p-4 text-xs font-medium shadow-lg backdrop-blur-xl ${
                notice.type === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              <div className="flex items-center gap-2">
                {notice.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                )}
                <span>{notice.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-white/70 hover:text-white cursor-pointer"
                aria-label={dict.common.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <GlassCard className="mb-6 p-4">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/60" />
            <input
              type="text"
              placeholder={dict.users.search_placeholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-full border border-white/20 bg-white/[0.08] py-2 pl-10 pr-4 text-xs text-white placeholder-white/40 focus:border-purple-400 focus:bg-white/[0.14] focus:outline-none focus:ring-4 focus:ring-purple-400/20 transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <GlassSelect
              value={roleFilter}
              onChange={(val) => {
                setRoleFilter(val);
                setPage(1);
              }}
              options={roleFilterOptions}
              className="w-40"
            />

            <button
              type="submit"
              className="rounded-full bg-white px-5 py-2 text-xs font-bold text-[#230b42] shadow-[0_0_15px_rgba(255,255,255,0.3)] transition-all hover:bg-white/90 active:scale-[0.98] cursor-pointer"
            >
              {dict.common.search}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
              >
                {dict.common.clear_filters}
              </button>
            )}
          </div>
        </form>
      </GlassCard>

      {/* Mobile Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {loading ? (
          <GlassCard className="p-6 text-center text-xs text-violet-200/75">
            {dict.common.loading}
          </GlassCard>
        ) : users.length === 0 ? (
          <GlassCard className="p-8 text-center">
            <Users className="mx-auto h-10 w-10 text-violet-400/30" />
            <p className="mt-3 text-sm font-semibold text-white">{dict.users.no_users}</p>
            <p className="mt-1 text-xs text-violet-200/60">{dict.users.no_users_desc}</p>
          </GlassCard>
        ) : (
          users.map((item) => {
            const isCurrent = Boolean(currentAdmin && item.id === currentAdmin.id);
            const draft = drafts[item.id];
            const effectiveRole = draft?.role ?? item.role;
            const effectiveStatus = draft?.isActive ?? item.isActive;
            const isDirty = Boolean(draft);
            const isRowSaving = savingUserIds.has(item.id) || savingAll;

            return (
              <GlassCard
                key={item.id}
                className={`p-4 space-y-3 ${isDirty ? 'border-amber-400/45 bg-purple-500/15' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-gradient-to-br from-purple-500/20 to-indigo-500/10 font-bold text-purple-200 text-xs">
                      {item.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-white">
                          @{item.username}
                        </span>
                        {isCurrent && (
                          <span className="rounded-full bg-purple-500/20 px-2 py-0.5 font-mono text-xs text-purple-300">
                            {dict.users.you_badge}
                          </span>
                        )}
                        {isDirty && (
                          <span className="rounded-full border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 font-mono text-xs text-amber-300">
                            {dict.users.unsaved_badge}
                          </span>
                        )}
                      </div>
                      <p className="truncate font-mono text-xs text-violet-200/75">
                        {item.email || dict.users.email_not_linked}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={effectiveStatus}
                    aria-label={`${dict.users.status} ${item.username}`}
                    disabled={Boolean(isCurrent || isRowSaving)}
                    onClick={() => handleDraftStatusChange(item)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                      effectiveStatus ? 'bg-emerald-500' : 'bg-slate-700'
                    } ${isCurrent ? 'opacity-60 cursor-not-allowed' : ''}`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                        effectiveStatus ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                  <GlassSelect
                    size="sm"
                    value={effectiveRole}
                    disabled={Boolean(isCurrent || isRowSaving)}
                    onChange={(val) => handleDraftRoleChange(item, val as 'ADMIN' | 'USER')}
                    options={rowRoleOptions}
                    className="w-32"
                  />

                  {isDirty ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleSaveUser(item)}
                        disabled={isRowSaving}
                        className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-purple-500 to-indigo-500 px-3 py-1.5 text-xs font-bold text-white shadow-[0_0_12px_rgba(168,85,247,0.4)] cursor-pointer disabled:opacity-50"
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                        <span>{isRowSaving ? dict.users.saving : dict.users.save}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancelRowEdit(item.id)}
                        disabled={isRowSaving}
                        aria-label={dict.users.cancel}
                        className="rounded-full p-1.5 text-violet-300/70 hover:bg-white/10 hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="font-mono text-xs text-violet-300/70">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </GlassCard>
            );
          })
        )}

        {totalPages > 1 && (
          <GlassCard className="flex flex-col gap-3 p-4 text-xs text-violet-300/80 font-mono">
            <span>{paginationText}</span>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                {dict.common.previous}
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                {dict.common.next}
              </button>
            </div>
          </GlassCard>
        )}
      </div>

      {/* Desktop Users Table (>= md) */}
      <GlassCard className="hidden md:block overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-left text-xs min-w-[860px]">
            <thead className="border-b border-white/10 bg-white/[0.04] font-mono uppercase tracking-wider text-violet-300/80 whitespace-nowrap">
              <tr>
                <th className="w-[26%] px-6 py-4">{dict.auth.field_username}</th>
                <th className="w-[24%] px-6 py-4">{dict.auth.field_email}</th>
                <th className="w-[14%] px-6 py-4">{dict.users.role}</th>
                <th className="w-[12%] px-6 py-4 text-center">{dict.users.status}</th>
                <th className="w-[12%] px-6 py-4 text-center">{dict.users.actions}</th>
                <th className="w-[12%] px-6 py-4 text-right">{dict.users.created_at}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 transition-opacity duration-300">
              {loading ? (
                [1, 2, 3, 4, 5].map((idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 shrink-0 rounded-xl bg-white/10" />
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="h-4 w-28 rounded bg-white/10" />
                          <div className="h-3 w-36 rounded bg-white/5" />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-36 rounded bg-white/10" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-7 w-24 rounded-lg bg-white/10" />
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="mx-auto h-6 w-11 rounded-full bg-white/10" />
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="mx-auto h-7 w-16 rounded-lg bg-white/10" />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="ml-auto h-4 w-20 rounded bg-white/10" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center animate-in fade-in-0 duration-200">
                    <Users className="mx-auto h-10 w-10 text-violet-400/30" />
                    <p className="mt-3 text-sm font-semibold text-white">{dict.users.no_users}</p>
                    <p className="mt-1 text-xs text-violet-200/60">{dict.users.no_users_desc}</p>
                  </td>
                </tr>
              ) : (
                users.map((item) => {
                  const isCurrent = Boolean(currentAdmin && item.id === currentAdmin.id);
                  const draft = drafts[item.id];
                  const effectiveRole = draft?.role ?? item.role;
                  const effectiveStatus = draft?.isActive ?? item.isActive;
                  const isDirty = Boolean(draft);
                  const isRowSaving = savingUserIds.has(item.id) || savingAll;

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors duration-200 hover:bg-white/[0.03] ${
                        isDirty ? 'bg-purple-500/[0.07]' : ''
                      }`}
                    >
                      {/* Username */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-gradient-to-br from-purple-500/20 to-indigo-500/10 font-bold text-purple-200">
                            {item.username.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 font-bold text-white">
                              <span className="truncate">@{item.username}</span>
                              {isCurrent && (
                                <span className="shrink-0 rounded-full bg-purple-500/20 px-2 py-0.5 font-mono text-xs text-purple-300">
                                  {dict.users.you_badge}
                                </span>
                              )}
                              {isDirty && (
                                <span className="shrink-0 rounded-full bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 font-mono text-xs text-amber-300">
                                  {dict.users.unsaved_badge}
                                </span>
                              )}
                            </div>
                            <span
                              className="block truncate font-mono text-xs text-violet-300/60"
                              title={item.id}
                            >
                              {item.id.slice(0, 8)}...
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="px-6 py-4">
                        <span
                          className="block truncate font-mono text-violet-200/80"
                          title={item.email || undefined}
                        >
                          {item.email || (
                            <span className="text-violet-300/50 italic">
                              {dict.users.email_not_linked}
                            </span>
                          )}
                        </span>
                      </td>

                      {/* Role */}
                      <td className="px-6 py-4">
                        <GlassSelect
                          size="sm"
                          value={effectiveRole}
                          disabled={Boolean(isCurrent || isRowSaving)}
                          onChange={(val) => handleDraftRoleChange(item, val as 'ADMIN' | 'USER')}
                          options={rowRoleOptions}
                          className="w-full max-w-[120px]"
                        />
                      </td>

                      {/* Status Switch */}
                      <td className="px-6 py-4 text-center">
                        <div className="inline-flex items-center justify-center">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={effectiveStatus}
                            aria-label={`${dict.users.status} ${item.username}`}
                            disabled={Boolean(isCurrent || isRowSaving)}
                            onClick={() => handleDraftStatusChange(item)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                              effectiveStatus ? 'bg-emerald-500' : 'bg-slate-700'
                            } ${isCurrent ? 'opacity-60 cursor-not-allowed' : ''}`}
                            title={
                              isCurrent
                                ? dict.users.self_warning
                                : effectiveStatus
                                  ? dict.users.inactive
                                  : dict.users.active
                            }
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                effectiveStatus ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-center">
                        {isDirty ? (
                          <div className="inline-flex items-center gap-1.5 animate-in fade-in-0 zoom-in-95 duration-150">
                            <button
                              type="button"
                              onClick={() => void handleSaveUser(item)}
                              disabled={isRowSaving}
                              className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-purple-500 to-indigo-500 px-3 py-1 text-xs font-bold text-white shadow-[0_0_12px_rgba(168,85,247,0.4)] hover:brightness-110 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                            >
                              {isRowSaving ? (
                                <RefreshCw className="h-3 w-3 animate-spin" />
                              ) : (
                                <Check className="h-3 w-3 stroke-[3]" />
                              )}
                              <span>{isRowSaving ? dict.users.saving : dict.users.save}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelRowEdit(item.id)}
                              disabled={isRowSaving}
                              title={dict.users.cancel}
                              aria-label={dict.users.cancel}
                              className="rounded-full p-1 text-violet-300/60 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono text-xs text-violet-300/40 select-none">
                            —
                          </span>
                        )}
                      </td>

                      {/* Created At */}
                      <td className="px-6 py-4 text-right font-mono text-violet-300/70">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-white/10 px-6 py-4 text-xs text-violet-300/75 font-mono">
            <span>{paginationText}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-full border border-white/20 bg-white/5 px-3 py-1 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                {dict.common.previous}
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-full border border-white/20 bg-white/5 px-3 py-1 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                {dict.common.next}
              </button>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}

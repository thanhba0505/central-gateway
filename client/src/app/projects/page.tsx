'use client';

import { useState, useEffect, useCallback } from 'react';
import { FolderGit2, Plus, RefreshCw, Shield, X } from 'lucide-react';
import { GlassCard } from '../../components/ui/glass-card';
import { GlassButton } from '../../components/ui/glass-button';
import { GlassInput } from '../../components/ui/glass-input';
import { api, Project } from '../../lib/api';
import { useTranslation } from '../../i18n';

export default function ProjectsPage() {
  const { dict } = useTranslation();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Register Application Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [slugInput, setSlugInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    try {
      const data = await api.getProjects();
      setProjects(data);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : dict.projects.load_error,
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dict.projects.load_error]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsModalOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const handleRefresh = () => {
    setRefreshing(true);
    void loadProjects();
  };

  const handleToggleStatus = async (project: Project) => {
    setTogglingId(project.id);
    setFeedback(null);
    try {
      const updated = await api.updateProjectStatus(project.id, !project.isActive);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setFeedback({
        type: 'ok',
        text: dict.projects.status_updated.replace('{name}', updated.name),
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : dict.common.error,
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    setFeedback(null);

    try {
      const created = await api.createProject({
        slug: slugInput.trim().toLowerCase(),
        name: nameInput.trim(),
        description: descriptionInput.trim() || undefined,
      });
      setIsModalOpen(false);
      setSlugInput('');
      setNameInput('');
      setDescriptionInput('');
      setFeedback({
        type: 'ok',
        text: dict.projects.create_success.replace('{name}', created.name),
      });
      await loadProjects();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : dict.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      {/* Page Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
            {dict.projects.title}
          </h1>
          <p className="mt-1 text-sm text-violet-200/70">{dict.projects.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white shadow-sm backdrop-blur-md transition-all hover:bg-white/15 active:scale-[0.98] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{dict.common.refresh}</span>
          </button>

          <GlassButton
            type="button"
            onClick={() => {
              setModalError(null);
              setIsModalOpen(true);
            }}
            className="gap-2 px-5 py-2.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            <span>{dict.projects.register_btn}</span>
          </GlassButton>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mb-6 flex items-center justify-between rounded-2xl border px-4 py-3 text-xs backdrop-blur-md ${
            feedback.type === 'ok'
              ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
              : 'border-rose-400/35 bg-rose-500/15 text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-white/70 hover:text-white cursor-pointer"
            aria-label={dict.common.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mobile Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {loading ? (
          <GlassCard className="p-6 text-center text-xs text-violet-200/75">
            {dict.projects.loading}
          </GlassCard>
        ) : projects.length === 0 ? (
          <GlassCard className="p-8 text-center">
            <FolderGit2 className="mx-auto h-10 w-10 text-violet-400/30" />
            <p className="mt-3 text-sm font-semibold text-white">{dict.projects.no_projects}</p>
            <p className="mt-1 text-xs text-violet-200/60">{dict.projects.no_projects_desc}</p>
          </GlassCard>
        ) : (
          projects.map((project) => {
            const isBusy = togglingId === project.id;
            return (
              <GlassCard key={project.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-gradient-to-br from-purple-500/20 to-indigo-500/10 font-mono text-sm font-bold text-white">
                      {project.slug.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{project.name}</p>
                      <code className="inline-block mt-0.5 rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 font-mono text-xs text-purple-300">
                        {project.slug}
                      </code>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={project.isActive}
                    disabled={isBusy}
                    onClick={() => void handleToggleStatus(project)}
                    title={project.isActive ? dict.projects.deactivate : dict.projects.activate}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 disabled:opacity-50 ${
                      project.isActive ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                        project.isActive ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <p className="text-xs text-violet-200/80">
                  {project.description || dict.dashboard.ecosystem_service}
                </p>

                <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                  <span className="inline-flex items-center gap-1 font-mono text-violet-300/75">
                    <Shield className="h-3.5 w-3.5 text-purple-400" />
                    {dict.projects.iam_connected}
                  </span>
                  <span className="font-mono text-violet-300/70">
                    {new Date(project.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </GlassCard>
            );
          })
        )}
      </div>

      {/* Desktop Projects Table (>= md) */}
      <GlassCard className="hidden md:block overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-left text-xs min-w-[760px]">
            <thead className="border-b border-white/10 bg-white/[0.04] font-mono uppercase tracking-wider text-violet-300/80 whitespace-nowrap">
              <tr>
                <th className="w-[26%] px-6 py-4">{dict.projects.field_name}</th>
                <th className="w-[16%] px-6 py-4">{dict.projects.col_slug}</th>
                <th className="w-[30%] px-6 py-4">{dict.projects.col_desc}</th>
                <th className="w-[16%] px-6 py-4 text-center">{dict.users.status}</th>
                <th className="w-[12%] px-6 py-4 text-right">{dict.users.created_at}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 transition-opacity duration-300">
              {loading ? (
                [1, 2, 3].map((idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 shrink-0 rounded-xl bg-white/10" />
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="h-4 w-32 rounded bg-white/10" />
                          <div className="h-3 w-24 rounded bg-white/5" />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-6 w-20 rounded bg-white/10" />
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-48 rounded bg-white/10" />
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="mx-auto h-5 w-16 rounded-full bg-white/10" />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="ml-auto h-4 w-20 rounded bg-white/10" />
                    </td>
                  </tr>
                ))
              ) : projects.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center animate-in fade-in-0 duration-200">
                    <FolderGit2 className="mx-auto h-10 w-10 text-violet-400/30" />
                    <p className="mt-3 text-sm font-semibold text-white">
                      {dict.projects.no_projects}
                    </p>
                    <p className="mt-1 text-xs text-violet-200/60">
                      {dict.projects.no_projects_desc}
                    </p>
                  </td>
                </tr>
              ) : (
                projects.map((project) => {
                  const isBusy = togglingId === project.id;
                  return (
                    <tr
                      key={project.id}
                      className="transition-colors duration-200 hover:bg-white/[0.03]"
                    >
                      {/* Application Name */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-gradient-to-br from-purple-500/20 to-indigo-500/10 font-mono text-sm font-bold text-white shadow-inner">
                            {project.slug.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="block truncate font-bold text-white text-xs">
                              {project.name}
                            </span>
                            <span className="flex items-center gap-1 font-mono text-xs text-violet-300/70">
                              <Shield className="h-3 w-3 text-purple-400 shrink-0" />
                              <span className="truncate">{dict.projects.iam_connected}</span>
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Slug */}
                      <td className="px-6 py-4">
                        <code className="inline-block max-w-full truncate rounded-md border border-white/10 bg-white/[0.06] px-2 py-1 font-mono text-xs text-purple-300">
                          {project.slug}
                        </code>
                      </td>

                      {/* Description */}
                      <td className="px-6 py-4">
                        <p
                          className="truncate text-xs text-violet-200/80"
                          title={project.description || undefined}
                        >
                          {project.description || (
                            <span className="text-violet-400/50 italic">
                              {dict.dashboard.ecosystem_service}
                            </span>
                          )}
                        </p>
                      </td>

                      {/* Status Toggle */}
                      <td className="px-6 py-4 text-center">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleStatus(project)}
                          title={
                            project.isActive ? dict.projects.deactivate : dict.projects.activate
                          }
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 font-mono text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                            project.isActive
                              ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                              : 'border border-rose-500/30 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              project.isActive
                                ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                                : 'bg-rose-400'
                            }`}
                          />
                          {project.isActive ? dict.common.active : dict.common.disabled}
                        </button>
                      </td>

                      {/* Created At */}
                      <td className="px-6 py-4 text-right font-mono text-violet-300/70">
                        {new Date(project.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Register Application Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="register-project-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
          onClick={() => setIsModalOpen(false)}
        >
          <GlassCard
            className="max-h-[90vh] w-full max-w-md overflow-y-auto p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="register-project-title" className="text-lg font-black text-white">
                {dict.projects.modal_register_title}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-full p-1.5 text-violet-200/70 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label={dict.common.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modalError && (
              <div className="mb-4 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">
                {modalError}
              </div>
            )}

            <form onSubmit={(e) => void handleCreateProject(e)} className="space-y-4">
              <GlassInput
                label={dict.projects.field_slug}
                value={slugInput}
                onChange={(e) => setSlugInput(e.target.value)}
                placeholder={dict.projects.field_slug_placeholder}
                required
              />

              <GlassInput
                label={dict.projects.field_name}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={dict.projects.field_name_placeholder}
                required
              />

              <GlassInput
                label={dict.projects.field_desc}
                value={descriptionInput}
                onChange={(e) => setDescriptionInput(e.target.value)}
                placeholder={dict.projects.field_desc_placeholder}
              />

              <div className="flex justify-end gap-3 pt-2">
                <GlassButton
                  type="button"
                  variant="glass"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 text-xs"
                >
                  {dict.common.cancel}
                </GlassButton>
                <GlassButton
                  type="submit"
                  isLoading={submitting}
                  loadingText={dict.common.saving}
                  className="px-6 py-2.5 text-xs"
                >
                  {dict.common.save}
                </GlassButton>
              </div>
            </form>
          </GlassCard>
        </div>
      )}
    </div>
  );
}

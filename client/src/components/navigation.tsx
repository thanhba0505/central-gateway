'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FolderGit2,
  LayoutDashboard,
  Users,
  Clock3,
  Compass,
  LogIn,
  LogOut,
  ChevronDown,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../lib/auth-context';
import { useTranslation } from '@/i18n';
import { LanguageSwitcher } from './ui/language-switcher';

export function Navigation() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { dict } = useTranslation();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Sliding active indicator state for desktop tabs
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [indicatorStyle, setIndicatorStyle] = useState({
    left: 0,
    width: 0,
    height: 0,
    opacity: 0,
  });

  const navItems = useMemo(
    () => [
      { name: dict.nav.overview, href: '/', icon: LayoutDashboard },
      { name: dict.nav.projects, href: '/projects', icon: FolderGit2 },
      { name: dict.nav.users, href: '/users', icon: Users },
      { name: dict.nav.cron, href: '/cron', icon: Clock3 },
      { name: dict.nav.platforms, href: '/platforms', icon: Compass },
    ],
    [dict],
  );

  // Update sliding indicator position on pathname, locale, or viewport resize
  useEffect(() => {
    const updateIndicator = () => {
      const activeIndex = navItems.findIndex((item) => item.href === pathname);
      if (activeIndex !== -1 && tabRefs.current[activeIndex]) {
        const el = tabRefs.current[activeIndex];
        if (el) {
          setIndicatorStyle({
            left: el.offsetLeft,
            width: el.offsetWidth,
            height: el.offsetHeight,
            opacity: 1,
          });
          return;
        }
      }
      setIndicatorStyle((prev) => ({ ...prev, opacity: 0 }));
    };

    updateIndicator();
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [pathname, navItems]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
      }
    }

    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  return (
    <header className="shrink-0 z-30 border-b border-white/15 bg-[#140628]/85 backdrop-blur-2xl shadow-[0_4px_30px_rgba(16,3,32,0.5)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Brand Logo & Navigation */}
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-center gap-2 select-none py-1 cursor-pointer">
            <span className="text-lg font-black tracking-tight text-white transition-colors group-hover:text-purple-200">
              Central
            </span>
            <span className="text-lg font-black tracking-tight bg-gradient-to-r from-purple-400 via-fuchsia-300 to-indigo-300 bg-clip-text text-transparent group-hover:from-purple-300 group-hover:to-indigo-200 transition-all">
              Gateway
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.9)] group-hover:scale-125 transition-transform" />
          </Link>

          {/* Desktop Navigation Tabs with Sliding Active Pill Segmented Track */}
          <nav className="relative hidden items-center rounded-full border border-white/15 bg-white/[0.06] p-1 shadow-inner backdrop-blur-xl md:flex">
            {/* Smooth Sliding Active Pill Indicator */}
            <div
              className="absolute left-0 top-1 bottom-1 rounded-full border border-purple-400/50 bg-gradient-to-r from-purple-500/35 to-indigo-500/30 shadow-[0_0_15px_rgba(168,85,247,0.35)] backdrop-blur-md transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none"
              style={{
                transform: `translate3d(${indicatorStyle.left}px, 0, 0)`,
                width: `${indicatorStyle.width}px`,
                opacity: indicatorStyle.opacity,
              }}
            />

            {navItems.map((item, idx) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  className={`relative z-10 flex h-7 items-center gap-2 rounded-full px-3.5 text-xs font-mono font-medium transition-colors duration-200 select-none cursor-pointer ${
                    isActive ? 'text-white font-bold' : 'text-violet-200/70 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Controls: Language Switcher & User Account Tag */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Language Switcher (Exact height h-8) */}
          <LanguageSwitcher variant="toggle" />

          {/* User Account / Login */}
          {user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className="inline-flex h-8 max-w-[140px] sm:max-w-none items-center gap-1.5 sm:gap-2 rounded-full border border-purple-400/30 bg-purple-500/15 px-2.5 sm:px-3 text-xs text-purple-200 backdrop-blur-md transition-all duration-200 hover:border-purple-400/50 hover:bg-purple-500/25 active:scale-[0.98] cursor-pointer select-none"
                aria-expanded={isDropdownOpen}
                aria-haspopup="true"
              >
                <span className="hidden sm:inline font-semibold text-purple-300">{user.role}</span>
                <span className="truncate text-white font-medium">@{user.username}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-violet-300/80 transition-transform duration-200 ${
                    isDropdownOpen ? 'rotate-180 text-purple-300' : ''
                  }`}
                />
              </button>

              {/* Account Dropdown Menu with Expanding Animation */}
              {isDropdownOpen && (
                <div className="absolute right-0 mt-1.5 w-64 rounded-2xl border border-white/20 bg-[#190733]/98 p-2 shadow-[0_16px_50px_rgba(10,2,22,0.9)] backdrop-blur-2xl z-50 origin-top-right transition-all duration-200 ease-out animate-in fade-in-0 zoom-in-95">
                  {/* Account Summary Header */}
                  <div className="px-3 py-2.5 border-b border-white/10">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/20 text-purple-300">
                        <UserCheck className="h-4 w-4" />
                      </div>
                      <div className="overflow-hidden">
                        <p className="truncate text-xs font-semibold text-white">
                          @{user.username}
                        </p>
                        <p className="truncate text-xs text-violet-300/75">
                          {user.email || dict.nav.profile}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                      <span className="font-mono text-xs text-emerald-300">
                        {dict.nav.role}: {user.role}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        logout();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <LogOut className="h-4 w-4 text-rose-400" />
                      <span>{dict.nav.logout}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-[#230b42] shadow-[0_0_18px_rgba(255,255,255,0.4)] transition-all hover:bg-white/95 hover:shadow-[0_0_24px_rgba(255,255,255,0.6)] active:scale-[0.98] cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{dict.nav.login}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Navigation Links (Wrapped pill grid so all routes remain visible without horizontal clipping) */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden flex-wrap items-center justify-center border-t border-white/10 bg-[#140628]/80 px-3 py-2 gap-1.5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'border border-purple-400/50 bg-purple-500/30 text-white shadow-sm'
                  : 'text-violet-200/75 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

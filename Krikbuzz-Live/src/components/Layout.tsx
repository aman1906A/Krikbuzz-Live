import React, { useState } from 'react';
import {
  Activity,
  Home,
  MessageSquare,
  Sparkles,
  Target,
  Trophy,
  User,
  Menu,
  X,
  LogOut,
} from 'lucide-react';
import { NavRoute } from '../types';
import { useAuth } from '../context/AuthContext';

interface LayoutProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  connectionState: 'connecting' | 'live' | 'reconnecting';
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'live', label: 'Live Matches', icon: Activity },
  { id: 'predictions', label: 'Predictions', icon: Target },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'chat', label: 'Fan Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask AI', icon: Sparkles },
  { id: 'profile', label: 'My Profile', icon: User },
];

export const Layout: React.FC<LayoutProps> = ({
  activeRoute,
  onNavigate,
  connectionState,
  children,
}) => {
  const { user, openAuthModal, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (route: NavRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F1F5F9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0E1729] border-r border-white/[0.08] z-30">
        <div className="h-16 px-6 flex items-center gap-3 border-b border-white/[0.06]">
          <button
            onClick={() => handleSelect('home')}
            className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E676] rounded-lg"
          >
            <span className="w-8 h-8 rounded-lg bg-[#00E676] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="8" stroke="#0B1220" strokeWidth="2.4" />
                <path d="M8.2 5.4 C11 9.5, 11 14.5, 8.2 18.6" stroke="#0B1220" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M15.8 5.4 C13 9.5, 13 14.5, 15.8 18.6" stroke="#0B1220" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
              Krikbuzz Live
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E676] ${
                  active
                    ? 'bg-[#151F30] text-[#00E676]'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/[0.06]">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => handleSelect('profile')}
                className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90"
              >
                <span className="w-8 h-8 rounded-full bg-[#1A273C] text-[#00E676] font-display font-bold text-xs flex items-center justify-center shrink-0">
                  {user.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{user.name}</div>
                  <div className="text-xs text-slate-400 capitalize">{user.role}</div>
                </div>
              </button>
              <button
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <button
                onClick={() => openAuthModal('login')}
                className="w-full py-2 px-4 rounded-xl bg-[#00E676] text-[#0B1220] text-sm font-semibold hover:bg-[#00C864] transition-colors"
              >
                Sign In
              </button>
              <button
                onClick={() => openAuthModal('signup')}
                className="w-full py-2 px-4 rounded-xl bg-white/[0.06] text-white text-sm font-medium hover:bg-white/[0.1] transition-colors"
              >
                Create Account
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Bar (3-zone contract) */}
        <header className="sticky top-0 z-20 h-16 bg-[#0B1220]/90 backdrop-blur-md border-b border-white/[0.08] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-300 hover:bg-white/[0.06]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => handleSelect('home')}
              className="lg:hidden font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
            >
              Krikbuzz Live
            </button>
            <div className="hidden lg:flex items-center gap-2 text-sm text-slate-400 whitespace-nowrap">
              <span className="text-white font-medium capitalize">
                {NAV_ITEMS.find((i) => i.id === activeRoute)?.label || 'Home'}
              </span>
              <span aria-hidden="true">/</span>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span
                  className={`w-2 h-2 rounded-full ${
                    connectionState === 'live'
                      ? 'bg-[#00E676] animate-live-dot'
                      : connectionState === 'reconnecting'
                        ? 'bg-amber-400'
                        : 'bg-slate-400'
                  }`}
                />
                {connectionState === 'live'
                  ? 'Live feed'
                  : connectionState === 'reconnecting'
                    ? 'Reconnecting'
                    : 'Connecting'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                onClick={() => handleSelect('profile')}
                className="px-3.5 py-2 rounded-xl bg-[#151F30] text-sm font-medium text-white hover:bg-[#1A273C] transition-colors whitespace-nowrap shrink-0"
              >
                {user.name.split(' ')[0]}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openAuthModal('login')}
                  className="hidden sm:inline-flex px-3.5 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Log in
                </button>
                <button
                  onClick={() => openAuthModal('signup')}
                  className="px-4 py-2 rounded-xl bg-[#00E676] text-[#0B1220] text-sm font-semibold hover:bg-[#00C864] transition-colors whitespace-nowrap shrink-0"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-[#0E1729] h-full flex flex-col border-r border-white/[0.08]">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.06]">
              <span className="font-display text-lg font-bold text-white">Krikbuzz Live</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${
                      active ? 'bg-[#151F30] text-[#00E676]' : 'text-slate-300 hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/[0.06]">
              {user ? (
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/[0.06] text-white text-sm font-medium"
                >
                  Sign Out ({user.name})
                </button>
              ) : (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal('login');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#00E676] text-[#0B1220] text-sm font-semibold"
                >
                  Sign In / Sign Up
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compact Mobile Bottom Nav (strictly <= 60px so aggregate sticky stays well under 15%) */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-[#0E1729]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-5 h-14"
      >
        {[
          { id: 'home' as NavRoute, label: 'Home', icon: Home },
          { id: 'live' as NavRoute, label: 'Live', icon: Activity },
          { id: 'predictions' as NavRoute, label: 'Predict', icon: Target },
          { id: 'leaderboard' as NavRoute, label: 'Ranks', icon: Trophy },
          { id: 'chat' as NavRoute, label: 'Chat', icon: MessageSquare },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelect(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-[#00E676]' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

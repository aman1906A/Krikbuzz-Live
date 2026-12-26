import React, { useState } from 'react';
import { LogOut, Play, Pause, RotateCcw, Zap, ShieldCheck, Bell } from 'lucide-react';
import { MatchDetail } from '../types';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../services/api';

interface ProfilePageProps {
  match: MatchDetail | null;
  onRefreshMatch: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ match, onRefreshMatch }) => {
  const { user, token, stats, hasAdmin, openAuthModal, logout } = useAuth();
  const [adminMsg, setAdminMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const runSimAction = async (action: 'ball' | 'start' | 'pause' | 'reset') => {
    if (!token || !match) return;
    setBusy(true);
    setAdminMsg(null);
    try {
      const res = await api.simulate(match.id, action, token);
      setAdminMsg({
        kind: 'ok',
        text:
          action === 'ball'
            ? `Simulated ball #${res.seq ?? ''}`
            : `Simulator action "${action}" completed.`,
      });
      onRefreshMatch();
    } catch (err) {
      setAdminMsg({
        kind: 'err',
        text: err instanceof ApiError ? err.message : 'Admin action failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const requestWicketNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setNotifStatus('unsupported');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotifStatus(permission);
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto py-12 text-center space-y-5">
        <h1 className="font-display text-3xl font-bold text-white">Your Profile</h1>
        <p className="text-sm text-slate-400">
          Sign in or create a free fan account to save predictions, climb the leaderboard, and join live match chat.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            onClick={() => openAuthModal('login')}
            className="px-6 py-2.5 rounded-xl bg-[#00E676] text-[#0B1220] text-sm font-semibold hover:bg-[#00C864] transition-colors"
          >
            Sign In
          </button>
          <button
            onClick={() => openAuthModal('signup')}
            className="px-6 py-2.5 rounded-xl bg-[#151F30] text-white text-sm font-medium hover:bg-[#1A273C] transition-colors"
          >
            Create Fan Account
          </button>
          {!hasAdmin && (
            <button
              onClick={() => openAuthModal('admin')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-[#00E676]/40 text-[#00E676] text-sm font-medium hover:bg-[#00E676]/10 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Setup
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#151F30] border border-[#00E676]/30 text-[#00E676] font-display text-xl font-bold flex items-center justify-center">
            {user.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">{user.name}</h1>
            <p className="text-sm text-slate-400">
              {user.email} · <span className="capitalize text-slate-300">{user.role}</span>
            </p>
          </div>
        </div>
        <button
          onClick={logout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#151F30] text-slate-200 text-sm font-medium hover:bg-[#1A273C] self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total points', value: stats?.totalPoints ?? 0, accent: true },
          { label: 'Predictions', value: stats?.totalPredictions ?? 0 },
          { label: 'Exact hits', value: stats?.correctPredictions ?? 0 },
          { label: 'Accuracy', value: `${(stats?.accuracy ?? 0).toFixed(1)}%` },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl bg-[#151F30] p-5">
            <div className="text-xs text-slate-400 mb-1.5">{item.label}</div>
            <div
              className={`font-mono-num text-2xl font-bold ${
                item.accent ? 'text-[#00E676]' : 'text-white'
              }`}
            >
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Wicket Alerts Preference */}
      <div className="rounded-2xl bg-[#151F30] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Bell className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-semibold text-white">Wicket alerts</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Optional browser notifications when a wicket falls during the live demo match.
            </p>
          </div>
        </div>
        <button
          onClick={requestWicketNotifications}
          disabled={notifStatus === 'granted' || notifStatus === 'unsupported'}
          className="px-4 py-2 rounded-xl bg-white/[0.08] text-white text-xs font-semibold hover:bg-white/[0.14] disabled:opacity-60 whitespace-nowrap self-start sm:self-auto"
        >
          {notifStatus === 'granted'
            ? 'Alerts enabled'
            : notifStatus === 'denied'
              ? 'Blocked in browser'
              : notifStatus === 'unsupported'
                ? 'Not supported'
                : 'Enable alerts'}
        </button>
      </div>

      {/* Admin Controls (strictly RBAC-protected on backend too) */}
      {user.role === 'admin' && match && (
        <div className="rounded-2xl bg-[#151F30] border border-[#00E676]/25 p-5 sm:p-6 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E676] mb-1">
              <ShieldCheck className="w-4 h-4" />
              Admin simulator controls
            </div>
            <p className="text-xs text-slate-400">
              Manually trigger a delivery, pause/resume the backend loop, or reset match #{match.matchNumber}.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => void runSimAction('ball')}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00E676] text-[#0B1220] text-xs font-semibold hover:bg-[#00C864] disabled:opacity-60"
            >
              <Zap className="w-3.5 h-3.5" />
              Bowl Next Delivery
            </button>
            <button
              onClick={() => void runSimAction('start')}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] text-white text-xs font-medium hover:bg-white/[0.14] disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              Resume Auto-Sim
            </button>
            <button
              onClick={() => void runSimAction('pause')}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] text-white text-xs font-medium hover:bg-white/[0.14] disabled:opacity-60"
            >
              <Pause className="w-3.5 h-3.5" />
              Pause Auto-Sim
            </button>
            <button
              onClick={() => void runSimAction('reset')}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500/15 text-red-200 text-xs font-medium hover:bg-red-500/25 disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Match
            </button>
          </div>

          {adminMsg && (
            <div
              className={`rounded-xl px-3.5 py-2 text-xs ${
                adminMsg.kind === 'ok'
                  ? 'bg-[#00E676]/10 text-[#00E676]'
                  : 'bg-red-500/10 text-red-300'
              }`}
            >
              {adminMsg.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

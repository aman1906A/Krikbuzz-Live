import { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useMatchSocket } from './hooks/useMatchSocket';
import { NavRoute } from './types';
import { Layout } from './components/Layout';
import { AuthModal } from './components/AuthModal';
import { AskAIDrawer } from './components/AskAIDrawer';
import { HomePage } from './pages/HomePage';
import { LiveMatchPage } from './pages/LiveMatchPage';
import { PredictionsPage } from './pages/PredictionsPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { ChatPage } from './pages/ChatPage';
import { AskAIPage } from './pages/AskAIPage';
import { ProfilePage } from './pages/ProfilePage';

function AppShell() {
  const [route, setRoute] = useState<NavRoute>('home');
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const { refreshProfile } = useAuth();
  const lastWicketSeqRef = useRef<number>(0);

  const {
    matches,
    match,
    balls,
    chatMessages,
    leaderboard,
    insight,
    viewers,
    connectionState,
    loading,
    error,
    lastPredictionResult,
    reload,
    refreshInsight,
    refreshLeaderboard,
  } = useMatchSocket('demo');

  // Optional browser wicket push notification if user enabled alerts
  useEffect(() => {
    const latest = balls[0];
    if (!latest || !latest.wicket.fallen) return;
    if (latest.seq <= lastWicketSeqRef.current) return;
    lastWicketSeqRef.current = latest.seq;

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(`WICKET! ${latest.totalScore}/${latest.totalWickets}`, {
          body: latest.commentary,
        });
      } catch {
        // Ignore browsers blocking notifications in iframe
      }
    }
  }, [balls]);

  // Refresh user's prediction stats whenever an over finishes and scores update
  useEffect(() => {
    if (lastPredictionResult) {
      void refreshProfile();
    }
  }, [lastPredictionResult, refreshProfile]);

  const navigate = (next: NavRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <Layout activeRoute={route} onNavigate={navigate} connectionState={connectionState}>
      {error && (
        <div className="mb-6 rounded-2xl bg-red-500/10 border border-red-500/30 px-5 py-4 flex items-center justify-between gap-4 text-sm text-red-200">
          <span>{error}</span>
          <button
            onClick={() => void reload()}
            className="px-3.5 py-1.5 rounded-lg bg-red-500/20 text-white text-xs font-semibold hover:bg-red-500/30 shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {lastPredictionResult && (
        <div className="mb-5 rounded-xl bg-[#00E676]/12 border border-[#00E676]/30 px-4 py-2.5 text-xs text-[#00E676] flex flex-wrap items-center justify-between gap-2">
          <span>
            Over {lastPredictionResult.over} complete: {lastPredictionResult.totalRuns} runs (
            {lastPredictionResult.bucket} bucket). {lastPredictionResult.scoredCount} prediction
            {lastPredictionResult.scoredCount === 1 ? '' : 's'} scored.
          </span>
          <button
            onClick={() => navigate('leaderboard')}
            className="font-semibold underline hover:text-white"
          >
            View leaderboard
          </button>
        </div>
      )}

      {route === 'home' && (
        <HomePage
          match={match}
          matches={matches}
          balls={balls}
          leaderboard={leaderboard}
          insight={insight}
          viewers={viewers}
          loading={loading}
          onNavigate={navigate}
          onRefreshInsight={() => void refreshInsight()}
        />
      )}

      {route === 'live' && (
        <LiveMatchPage
          match={match}
          balls={balls}
          chatMessages={chatMessages}
          viewers={viewers}
          loading={loading}
          onLeaderboardDirty={() => {
            void refreshLeaderboard();
            void refreshProfile();
          }}
        />
      )}

      {route === 'predictions' && (
        <PredictionsPage
          match={match}
          leaderboard={leaderboard}
          viewers={viewers}
          loading={loading}
          onPredicted={() => {
            void refreshLeaderboard();
            void refreshProfile();
          }}
        />
      )}

      {route === 'leaderboard' && (
        <LeaderboardPage
          leaderboard={leaderboard}
          onGoPredict={() => navigate('predictions')}
        />
      )}

      {route === 'chat' && <ChatPage match={match} messages={chatMessages} />}

      {route === 'ask' && <AskAIPage match={match} />}

      {route === 'profile' && (
        <ProfilePage match={match} onRefreshMatch={() => void reload()} />
      )}

      <AuthModal />

      {route !== 'ask' && (
        <AskAIDrawer
          matchId={match?.id || 'demo'}
          matchTitle={match?.title || 'Demo Match'}
          open={aiDrawerOpen}
          onOpenChange={setAiDrawerOpen}
        />
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

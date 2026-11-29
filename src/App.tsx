import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArenaStage } from './components/ArenaStage';
import { LeaderboardPanel, PanelTab } from './components/LeaderboardPanel';
import { WORLD_FLAGS } from './data/flags';
import { BattleEngine } from './engine/battleEngine';
import {
  ArenaSnapshot,
  FlagCountry,
  GameSpeed,
  GameState,
  LeaderboardEntry,
  MatchRecord,
} from './types/game';
import { soundFX } from './utils/soundEffects';

const STORAGE_KEY = 'flag_arena_250_records_v1';
const AUTO_NEXT_SECONDS = 5;

function loadStoredHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return [];
  } catch {
    return [];
  }
}

function deriveLeaderboard(records: MatchRecord[]): LeaderboardEntry[] {
  const map = new Map<string, LeaderboardEntry>();

  for (const rec of records) {
    const winEntry = map.get(rec.winnerCode) ?? {
      code: rec.winnerCode,
      name: rec.winnerName,
      wins: 0,
      runnerUps: 0,
      lastWonMatch: 0,
    };
    winEntry.wins += 1;
    winEntry.lastWonMatch = Math.max(winEntry.lastWonMatch, rec.matchNumber);
    map.set(rec.winnerCode, winEntry);

    if (rec.runnerUpCode && rec.runnerUpCode !== rec.winnerCode) {
      const ruEntry = map.get(rec.runnerUpCode) ?? {
        code: rec.runnerUpCode,
        name: rec.runnerUpName,
        wins: 0,
        runnerUps: 0,
        lastWonMatch: 0,
      };
      ruEntry.runnerUps += 1;
      map.set(rec.runnerUpCode, ruEntry);
    }
  }

  return Array.from(map.values())
    .filter((entry) => entry.wins > 0)
    .sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.runnerUps !== a.runnerUps) return b.runnerUps - a.runnerUps;
      return b.lastWonMatch - a.lastWonMatch;
    });
}

export default function App() {
  const engineRef = useRef<BattleEngine | null>(null);

  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>(() => loadStoredHistory());
  const [matchNumber, setMatchNumber] = useState<number>(() => {
    const existing = loadStoredHistory();
    return existing.length > 0 ? existing[0].matchNumber + 1 : 1;
  });

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [speed, setSpeed] = useState<GameSpeed>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [panelTab, setPanelTab] = useState<PanelTab>('leaderboard');
  const [mobileLeaderboardOpen, setMobileLeaderboardOpen] = useState<boolean>(false);

  const [snapshot, setSnapshot] = useState<ArenaSnapshot>({
    remainingFlags: WORLD_FLAGS,
    remainingCount: WORLD_FLAGS.length,
    eliminatedCount: 0,
    recentEliminations: [],
    stageBanner: null,
    elapsedSeconds: 0,
  });

  const [championInfo, setChampionInfo] = useState<{
    winner: FlagCountry;
    runnerUp: FlagCountry;
    durationSeconds: number;
    totalWins: number;
  } | null>(null);

  const [countdownSeconds, setCountdownSeconds] = useState<number>(AUTO_NEXT_SECONDS);
  const matchHistoryRef = useRef<MatchRecord[]>(matchHistory);

  // Persist history to localStorage and keep ref synced
  useEffect(() => {
    matchHistoryRef.current = matchHistory;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(matchHistory));
    } catch {
      // Ignore quota errors
    }
  }, [matchHistory]);

  const leaderboard = useMemo(() => deriveLeaderboard(matchHistory), [matchHistory]);

  const launchNextMatch = useCallback((nextNum: number) => {
    setChampionInfo(null);
    setMatchNumber(nextNum);
    setGameState('PLAYING');
    engineRef.current?.startNewMatch();
  }, []);

  const handleStartTournament = useCallback(() => {
    soundFX.unlock();
    soundFX.playCountdownTick(true);
    setChampionInfo(null);
    setGameState('PLAYING');
    setMobileLeaderboardOpen(false);
    engineRef.current?.startNewMatch();
  }, []);

  const handleTogglePause = useCallback(() => {
    soundFX.unlock();
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const handleRestartCurrentMatch = useCallback(() => {
    soundFX.unlock();
    setChampionInfo(null);
    setGameState('PLAYING');
    engineRef.current?.startNewMatch();
  }, []);

  const handleSkipCountdown = useCallback(() => {
    soundFX.unlock();
    soundFX.playCountdownTick(true);
    launchNextMatch(matchNumber + 1);
  }, [launchNextMatch, matchNumber]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundFX.setMuted(next);
      return next;
    });
  }, []);

  const handleClearLeaderboard = useCallback(() => {
    setMatchHistory([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const handleChampionCrowned = useCallback(
    (winner: FlagCountry, runnerUp: FlagCountry, durationSeconds: number) => {
      const completedMatchNum = matchNumber;
      const newRecord: MatchRecord = {
        matchNumber: completedMatchNum,
        winnerCode: winner.code,
        winnerName: winner.name,
        runnerUpCode: runnerUp.code,
        runnerUpName: runnerUp.name,
        durationSeconds,
        completedAt: Date.now(),
      };

      const updated = [newRecord, ...matchHistoryRef.current].slice(0, 200);
      const totalWinsForWinner = updated.filter((r) => r.winnerCode === winner.code).length;

      setMatchHistory(updated);
      setChampionInfo({
        winner,
        runnerUp,
        durationSeconds,
        totalWins: totalWinsForWinner,
      });
      setCountdownSeconds(AUTO_NEXT_SECONDS);
      setGameState('CHAMPION_ANNOUNCED');
    },
    [matchNumber]
  );

  // Automatic countdown to next match after champion is crowned
  useEffect(() => {
    if (gameState !== 'CHAMPION_ANNOUNCED') return;

    let remaining = AUTO_NEXT_SECONDS;
    const timer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(timer);
        soundFX.playCountdownTick(true);
        launchNextMatch(matchNumber + 1);
      } else {
        soundFX.playCountdownTick(false);
        setCountdownSeconds(remaining);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [gameState, launchNextMatch, matchNumber]);

  return (
    <div className="h-screen flex flex-col bg-[#090E1A] text-slate-100 overflow-hidden">
      {/* Main Studio Workspace — Full Viewport Height without top/bottom chrome */}
      <main className="flex-1 min-h-0 w-full max-w-[1360px] mx-auto p-2 sm:p-4 lg:px-8 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-stretch">
        {/* Left / Center Focal Anchor: Pure Full-Height 9:16 Game Viewport */}
        <div className="lg:col-span-7 flex flex-col items-center justify-center min-h-0 h-full">
          <ArenaStage
            gameState={gameState}
            matchNumber={matchNumber}
            speed={speed}
            muted={muted}
            snapshot={snapshot}
            championInfo={championInfo}
            countdownSeconds={countdownSeconds}
            countdownTotal={AUTO_NEXT_SECONDS}
            leaderboardCount={leaderboard.length}
            engineRef={engineRef}
            onStartTournament={handleStartTournament}
            onTogglePause={handleTogglePause}
            onResume={handleTogglePause}
            onRestartMatch={handleRestartCurrentMatch}
            onSkipCountdown={handleSkipCountdown}
            onToggleMute={handleToggleMute}
            onCycleSpeed={() => setSpeed((prev) => (prev === 1 ? 2 : prev === 2 ? 4 : 1))}
            onOpenLeaderboard={() => setMobileLeaderboardOpen(true)}
            onSnapshot={setSnapshot}
            onChampionCrowned={handleChampionCrowned}
          />
        </div>

        {/* Right Side Companion Panel on Desktop */}
        <div className="hidden lg:flex lg:col-span-5 min-h-0 flex-col">
          <LeaderboardPanel
            activeTab={panelTab}
            onTabChange={setPanelTab}
            leaderboard={leaderboard}
            matchHistory={matchHistory}
            remainingFlags={snapshot.remainingFlags}
            totalMatchesCompleted={matchHistory.length}
            onClearLeaderboard={handleClearLeaderboard}
          />
        </div>
      </main>

      {/* Mobile / Narrow Viewport Leaderboard Drawer */}
      {mobileLeaderboardOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col bg-[#090E1A]/95 backdrop-blur-xs p-3">
          <div className="flex justify-end mb-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileLeaderboardOpen(false)}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="flex-1 min-h-0">
            <LeaderboardPanel
              activeTab={panelTab}
              onTabChange={setPanelTab}
              leaderboard={leaderboard}
              matchHistory={matchHistory}
              remainingFlags={snapshot.remainingFlags}
              totalMatchesCompleted={matchHistory.length}
              onClearLeaderboard={handleClearLeaderboard}
            />
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pause, Play, RotateCcw, SkipForward, Trophy, Volume2, VolumeX } from 'lucide-react';
import { BattleEngine, STAGE_HEIGHT, STAGE_WIDTH } from '../engine/battleEngine';
import {
  ArenaSnapshot,
  FlagCountry,
  GameSpeed,
  GameState,
} from '../types/game';
import { FlagBadge } from './FlagBadge';

interface ArenaStageProps {
  gameState: GameState;
  matchNumber: number;
  speed: GameSpeed;
  muted: boolean;
  snapshot: ArenaSnapshot;
  championInfo: {
    winner: FlagCountry;
    runnerUp: FlagCountry;
    durationSeconds: number;
    totalWins: number;
  } | null;
  countdownSeconds: number;
  countdownTotal: number;
  leaderboardCount: number;
  engineRef: React.MutableRefObject<BattleEngine | null>;
  onStartTournament: () => void;
  onTogglePause: () => void;
  onResume: () => void;
  onRestartMatch: () => void;
  onSkipCountdown: () => void;
  onToggleMute: () => void;
  onCycleSpeed: () => void;
  onOpenLeaderboard: () => void;
  onSnapshot: (snap: ArenaSnapshot) => void;
  onChampionCrowned: (winner: FlagCountry, runnerUp: FlagCountry, durationSeconds: number) => void;
}

function formatTime(totalSeconds: number): string {
  const s = Math.floor(totalSeconds);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function ArenaStage({
  gameState,
  matchNumber,
  speed,
  muted,
  snapshot,
  championInfo,
  countdownSeconds,
  countdownTotal,
  leaderboardCount,
  engineRef,
  onStartTournament,
  onTogglePause,
  onResume,
  onRestartMatch,
  onSkipCountdown,
  onToggleMute,
  onCycleSpeed,
  onOpenLeaderboard,
  onSnapshot,
  onChampionCrowned,
}: ArenaStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ gameState, speed });
  const callbacksRef = useRef({ onSnapshot, onChampionCrowned });

  useEffect(() => {
    stateRef.current = { gameState, speed };
  }, [gameState, speed]);

  useEffect(() => {
    callbacksRef.current = { onSnapshot, onChampionCrowned };
  }, [onSnapshot, onChampionCrowned]);

  useEffect(() => {
    const engine = new BattleEngine({
      onSnapshot: (snap) => callbacksRef.current.onSnapshot(snap),
      onChampionCrowned: (winner, runnerUp, dur) =>
        callbacksRef.current.onChampionCrowned(winner, runnerUp, dur),
    });
    engineRef.current = engine;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = STAGE_WIDTH * dpr;
    canvas.height = STAGE_HEIGHT * dpr;

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const { gameState: currentState, speed: currentSpeed } = stateRef.current;
      const isPaused = currentState === 'PAUSED';
      const effectiveSpeed: GameSpeed = currentState === 'TITLE_MENU' ? 1 : currentSpeed;

      engine.update(dt, effectiveSpeed, isPaused);

      ctx.save();
      ctx.scale(dpr, dpr);
      engine.render(ctx);
      ctx.restore();

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      engineRef.current = null;
    };
  }, [engineRef]);

  const survivalPct = Math.max(0, Math.min(100, (snapshot.remainingCount / 250) * 100));
  const latestElims = snapshot.recentEliminations.slice(0, 3);
  const isFinalists = gameState === 'PLAYING' && snapshot.remainingCount <= 4;

  return (
    <div className="relative aspect-[9/16] h-full max-w-full mx-auto rounded-2xl overflow-hidden bg-[#070B14] border border-white/12 shadow-[0_24px_64px_rgba(0,0,0,0.65)] select-none">
      {/* 9:16 High-DPI Live Battle Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        aria-label="Flag Arena 250 live elimination battle stage"
      />

      {/* Top Unobtrusive Broadcast HUD (never obscures active ring) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 px-4 pt-3.5 pb-6 bg-gradient-to-b from-[#070B14]/92 via-[#070B14]/60 to-transparent">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-display text-lg font-bold tracking-wide text-slate-100 leading-none">
              MATCH #{matchNumber}
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400 font-mono-tabular pointer-events-auto">
              <span>{formatTime(snapshot.elapsedSeconds)}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onCycleSpeed}
                className="text-amber-300 hover:text-amber-200 font-semibold transition-colors cursor-pointer"
                title="Cycle simulation speed (1x, 2x, 4x)"
              >
                {speed}×
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onToggleMute}
                className="text-slate-300 hover:text-white transition-colors cursor-pointer inline-flex items-center"
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                title={muted ? 'Unmute sound' : 'Mute sound'}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-500" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              {gameState === 'PLAYING' && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className="text-slate-300 hover:text-white transition-colors cursor-pointer inline-flex items-center"
                    aria-label="Pause match"
                    title="Pause match"
                  >
                    <Pause className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="lg:hidden inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 transition-colors cursor-pointer ml-0.5"
                aria-label="Open leaderboard"
                title="Open leaderboard"
              >
                <Trophy className="w-3.5 h-3.5" />
                {leaderboardCount > 0 && <span>{leaderboardCount}</span>}
              </button>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="flex items-baseline justify-end gap-1 font-mono-tabular">
              <span
                className={`text-2xl font-bold leading-none ${
                  snapshot.remainingCount <= 16 ? 'text-amber-400' : 'text-white'
                }`}
              >
                {snapshot.remainingCount}
              </span>
              <span className="text-xs text-slate-400">/ 250</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400 leading-none">
              Flags Remaining
            </div>
          </div>
        </div>

        {/* Sleek Elimination Progress Hairline */}
        <div className="mt-2.5 h-1 w-full bg-slate-800/80 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-150 ${
              snapshot.remainingCount <= 16 ? 'bg-amber-400' : 'bg-sky-400'
            }`}
            style={{ width: `${survivalPct}%` }}
          />
        </div>
      </div>

      {/* Stage Milestone Callout (Final 64 / Final 16 / Final 4 / Championship Duel) */}
      <AnimatePresence>
        {gameState === 'PLAYING' && snapshot.stageBanner && (
          <motion.div
            key={snapshot.stageBanner}
            initial={{ opacity: 0, y: -12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-x-0 top-[14%] flex justify-center px-4"
          >
            <div className="px-4 py-1.5 rounded-lg bg-[#090E1A]/90 border border-amber-400/50 shadow-[0_0_24px_rgba(245,158,11,0.28)]">
              <span className="font-display text-xl font-extrabold tracking-wider text-amber-300 uppercase">
                {snapshot.stageBanner}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Live Elimination Ticker or Finalists Strip inside 9:16 frame */}
      {gameState === 'PLAYING' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-3.5 pb-3.5 pt-10 bg-gradient-to-t from-[#070B14]/95 via-[#070B14]/75 to-transparent">
          {isFinalists ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-amber-300">
                <span>Final Contenders</span>
                <span className="font-mono-tabular">{snapshot.remainingCount} Left</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {snapshot.remainingFlags.slice(0, 4).map((f) => (
                  <div
                    key={f.code}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-amber-400/25"
                  >
                    <FlagBadge flag={f} size="xs" />
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {f.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
                <span>Recent Eliminations</span>
                <span className="font-mono-tabular">{snapshot.eliminatedCount} Out</span>
              </div>
              <div className="space-y-1 min-h-[78px]">
                <AnimatePresence initial={false} mode="popLayout">
                  {latestElims.length === 0 ? (
                    <div className="text-xs text-slate-500 py-2">
                      Waiting for first ring knockout...
                    </div>
                  ) : (
                    latestElims.map((ev) => (
                      <motion.div
                        key={ev.id}
                        layout
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 12 }}
                        transition={{ duration: 0.18 }}
                        className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-md bg-slate-900/75 border border-white/6"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FlagBadge flag={ev.flag} size="xs" />
                          <span className="text-xs font-medium text-slate-200 truncate">
                            {ev.flag.name}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono-tabular text-rose-400 shrink-0">
                          #{ev.rank}
                        </span>
                      </motion.div>
                    ))
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TITLE_MENU Overlay */}
      <AnimatePresence>
        {gameState === 'TITLE_MENU' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#070B14]/72 backdrop-blur-[3px]"
          >
            <div className="w-full max-w-[300px] rounded-2xl bg-[#0F172A]/95 border border-white/12 p-6 shadow-2xl">
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400">
                <Trophy className="w-6 h-6" />
              </div>

              <h1 className="font-display text-4xl font-extrabold tracking-tight text-white leading-[1.05] text-balance">
                Flag Arena 250
              </h1>
              <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                250 world flags clash inside a rotating elimination ring until one champion remains.
              </p>

              <div className="mt-4 pt-3.5 border-t border-white/8 text-xs text-slate-400 flex items-center justify-center gap-2">
                <span>250 Nations</span>
                <span aria-hidden="true">·</span>
                <span>Auto-Cycling Matches</span>
              </div>

              <button
                type="button"
                onClick={onStartTournament}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-sm transition-all cursor-pointer whitespace-nowrap shadow-[0_8px_24px_rgba(245,158,11,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Tournament</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PAUSED Overlay */}
      <AnimatePresence>
        {gameState === 'PAUSED' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#070B14]/75 backdrop-blur-xs"
          >
            <div className="w-full max-w-[270px] rounded-2xl bg-[#0F172A]/95 border border-white/12 p-6 shadow-2xl">
              <h2 className="font-display text-3xl font-bold tracking-wide text-white">
                Match Paused
              </h2>
              <p className="mt-1.5 text-xs text-slate-400 font-mono-tabular">
                Match #{matchNumber} · {snapshot.remainingCount} Remaining
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onResume}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Resume Match</span>
                </button>
                <button
                  type="button"
                  onClick={onRestartMatch}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restart Match</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CHAMPION_ANNOUNCED Overlay (with automatic next-match countdown) */}
      <AnimatePresence>
        {gameState === 'CHAMPION_ANNOUNCED' && championInfo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 flex flex-col items-center justify-end p-4 pb-5 bg-gradient-to-t from-[#070B14]/96 via-[#070B14]/55 to-transparent"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="w-full rounded-2xl bg-[#0F172A]/95 border border-amber-400/40 p-5 text-center shadow-[0_16px_48px_rgba(0,0,0,0.7)]"
            >
              <div className="inline-flex items-center gap-1.5 text-amber-400 text-xs font-semibold tracking-wide">
                <Trophy className="w-4 h-4" />
                <span>Match #{matchNumber} Champion</span>
              </div>

              <div className="mt-3 flex justify-center">
                <FlagBadge
                  flag={championInfo.winner}
                  size="xl"
                  className="ring-2 ring-amber-400/70 shadow-[0_0_28px_rgba(245,158,11,0.3)]"
                />
              </div>

              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white leading-tight text-balance">
                {championInfo.winner.name}
              </h2>

              <div className="mt-1.5 flex items-center justify-center gap-2 text-xs text-slate-300 font-mono-tabular">
                <span>
                  {championInfo.totalWins} {championInfo.totalWins === 1 ? 'Title' : 'Titles'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{championInfo.durationSeconds}s</span>
              </div>

              <div className="mt-3 pt-3 border-t border-white/8 flex items-center justify-center gap-2 text-xs text-slate-400">
                <span>Runner-Up:</span>
                <FlagBadge flag={championInfo.runnerUp} size="xs" />
                <span className="text-slate-200 font-medium truncate max-w-[140px]">
                  {championInfo.runnerUp.name}
                </span>
              </div>

              {/* Auto-start countdown bar */}
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-300">
                    Next match starting in{' '}
                    <span className="font-mono-tabular font-bold text-amber-400">
                      {countdownSeconds}s
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={onSkipCountdown}
                    className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Start Now</span>
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-1000 ease-linear"
                    style={{
                      width: `${Math.max(0, (countdownSeconds / countdownTotal) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

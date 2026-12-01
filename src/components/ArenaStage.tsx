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

export const OBS_WIDTH = 1080;
export const OBS_HEIGHT = 1920;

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

    // Exact 1080x1920 native Full HD backing buffer for OBS Studio
    canvas.width = OBS_WIDTH;
    canvas.height = OBS_HEIGHT;
    const scaleX = OBS_WIDTH / STAGE_WIDTH;
    const scaleY = OBS_HEIGHT / STAGE_HEIGHT;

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
      ctx.scale(scaleX, scaleY);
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
    <div className="obs-stage relative shrink-0 overflow-hidden bg-[#070B14] select-none">
      {/* Native 1080x1920 Live Battle Canvas (fills 100% of exact 9:16 obs-stage with zero CSS transform drift) */}
      <canvas
        ref={canvasRef}
        width={OBS_WIDTH}
        height={OBS_HEIGHT}
        className="w-full h-full block"
        aria-label="Flag Arena 250 live 1080 by 1920 elimination battle stage"
      />

      {/* Top Broadcast HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 px-[3.2%] pt-[2.8%] pb-[5%] bg-gradient-to-b from-[#070B14]/92 via-[#070B14]/60 to-transparent">
        <div className="flex items-start justify-between gap-[2%]">
          <div className="min-w-0">
            <div className="font-display text-[calc(var(--u)*4)] font-bold tracking-wide text-slate-100 leading-none">
              MATCH #{matchNumber}
            </div>
            <div className="mt-[calc(var(--u)*1.1)] flex items-center gap-[calc(var(--u)*1.5)] text-[calc(var(--u)*2.1)] text-slate-400 font-mono-tabular pointer-events-auto">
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
                {muted ? (
                  <VolumeX className="w-[calc(var(--u)*2.5)] h-[calc(var(--u)*2.5)] text-slate-500" />
                ) : (
                  <Volume2 className="w-[calc(var(--u)*2.5)] h-[calc(var(--u)*2.5)]" />
                )}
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
                    <Pause className="w-[calc(var(--u)*2.5)] h-[calc(var(--u)*2.5)]" />
                  </button>
                </>
              )}
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="inline-flex items-center gap-[calc(var(--u)*0.8)] text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
                aria-label="Open leaderboard"
                title="Open leaderboard"
              >
                <Trophy className="w-[calc(var(--u)*2.5)] h-[calc(var(--u)*2.5)]" />
                {leaderboardCount > 0 && <span>{leaderboardCount}</span>}
              </button>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="flex items-baseline justify-end gap-[calc(var(--u)*0.8)] font-mono-tabular">
              <span
                className={`text-[calc(var(--u)*5.2)] font-bold leading-none ${
                  snapshot.remainingCount <= 16 ? 'text-amber-400' : 'text-white'
                }`}
              >
                {snapshot.remainingCount}
              </span>
              <span className="text-[calc(var(--u)*2.3)] text-slate-400">/ 250</span>
            </div>
            <div className="mt-[calc(var(--u)*0.9)] text-[calc(var(--u)*2)] text-slate-400 leading-none">
              Flags Remaining
            </div>
          </div>
        </div>

        {/* Sleek Elimination Progress Bar */}
        <div className="mt-[calc(var(--u)*1.8)] h-[calc(var(--u)*0.8)] w-full bg-slate-800/80 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-150 ${
              snapshot.remainingCount <= 16 ? 'bg-amber-400' : 'bg-sky-400'
            }`}
            style={{ width: `${survivalPct}%` }}
          />
        </div>
      </div>

      {/* Stage Milestone Callout */}
      <AnimatePresence>
        {gameState === 'PLAYING' && snapshot.stageBanner && (
          <motion.div
            key={snapshot.stageBanner}
            initial={{ opacity: 0, y: -16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-x-0 top-[13.5%] flex justify-center px-[4%]"
          >
            <div className="px-[calc(var(--u)*3.2)] py-[calc(var(--u)*1.1)] rounded-[calc(var(--u)*1.4)] bg-[#090E1A]/90 border border-amber-400/50 shadow-[0_0_32px_rgba(245,158,11,0.3)]">
              <span className="font-display text-[calc(var(--u)*4.2)] font-extrabold tracking-wider text-amber-300 uppercase">
                {snapshot.stageBanner}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Live Elimination Ticker or Finalists Strip */}
      {gameState === 'PLAYING' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-[3.2%] pb-[3%] pt-[8%] bg-gradient-to-t from-[#070B14]/96 via-[#070B14]/78 to-transparent">
          {isFinalists ? (
            <div>
              <div className="mb-[calc(var(--u)*1.2)] flex items-center justify-between text-[calc(var(--u)*2.1)] font-medium text-amber-300">
                <span>Final Contenders</span>
                <span className="font-mono-tabular">{snapshot.remainingCount} Left</span>
              </div>
              <div className="grid grid-cols-2 gap-[calc(var(--u)*1.3)]">
                {snapshot.remainingFlags.slice(0, 4).map((f) => (
                  <div
                    key={f.code}
                    className="flex items-center gap-[calc(var(--u)*1.6)] px-[calc(var(--u)*2)] py-[calc(var(--u)*1.4)] rounded-[calc(var(--u)*1.4)] bg-slate-900/90 border border-amber-400/30"
                  >
                    <FlagBadge
                      flag={f}
                      className="!w-[calc(var(--u)*4.6)] !h-[calc(var(--u)*3.1)] !rounded-[calc(var(--u)*0.5)]"
                    />
                    <span className="text-[calc(var(--u)*2.2)] font-semibold text-slate-100 truncate">
                      {f.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-[calc(var(--u)*1.2)] flex items-center justify-between text-[calc(var(--u)*2.1)] text-slate-400">
                <span>Recent Eliminations</span>
                <span className="font-mono-tabular">{snapshot.eliminatedCount} Out</span>
              </div>
              <div className="space-y-[calc(var(--u)*0.9)] min-h-[calc(var(--u)*16)]">
                <AnimatePresence initial={false} mode="popLayout">
                  {latestElims.length === 0 ? (
                    <div className="text-[calc(var(--u)*2.2)] text-slate-500 py-[calc(var(--u)*1.5)]">
                      Waiting for first knockout...
                    </div>
                  ) : (
                    latestElims.map((ev) => (
                      <motion.div
                        key={ev.id}
                        layout
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 16 }}
                        transition={{ duration: 0.18 }}
                        className="flex items-center justify-between gap-[calc(var(--u)*1.6)] px-[calc(var(--u)*2)] py-[calc(var(--u)*1)] rounded-[calc(var(--u)*1.1)] bg-slate-900/75 border border-white/8"
                      >
                        <div className="flex items-center gap-[calc(var(--u)*1.6)] min-w-0">
                          <FlagBadge
                            flag={ev.flag}
                            className="!w-[calc(var(--u)*4.4)] !h-[calc(var(--u)*3)] !rounded-[calc(var(--u)*0.45)]"
                          />
                          <span className="text-[calc(var(--u)*2.2)] font-medium text-slate-200 truncate">
                            {ev.flag.name}
                          </span>
                        </div>
                        <span className="text-[calc(var(--u)*2.1)] font-mono-tabular text-rose-400 shrink-0">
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
            className="absolute inset-0 flex flex-col items-center justify-center p-[6%] text-center bg-[#070B14]/72 backdrop-blur-[3px]"
          >
            <div className="w-[78%] max-w-[78%] rounded-[calc(var(--u)*3)] bg-[#0F172A]/95 border border-white/12 p-[calc(var(--u)*5)] shadow-2xl">
              <div className="mx-auto mb-[calc(var(--u)*2.8)] flex h-[calc(var(--u)*9.5)] w-[calc(var(--u)*9.5)] items-center justify-center rounded-[calc(var(--u)*2.2)] bg-amber-500/15 border border-amber-400/30 text-amber-400">
                <Trophy className="w-[calc(var(--u)*4.8)] h-[calc(var(--u)*4.8)]" />
              </div>

              <h1 className="font-display text-[calc(var(--u)*7.8)] font-extrabold tracking-tight text-white leading-[1.02] text-balance">
                Flag Arena 250
              </h1>
              <p className="mt-[calc(var(--u)*2.2)] text-[calc(var(--u)*2.7)] text-slate-300 leading-relaxed">
                250 world flags clash inside dual counter-rotating rings until one champion remains.
              </p>

              <div className="mt-[calc(var(--u)*3.2)] pt-[calc(var(--u)*2.8)] border-t border-white/10 text-[calc(var(--u)*2.2)] text-slate-400 flex items-center justify-center gap-[calc(var(--u)*1.6)]">
                <span>250 Nations</span>
                <span aria-hidden="true">·</span>
                <span>1080×1920</span>
                <span aria-hidden="true">·</span>
                <span>Auto-Cycling</span>
              </div>

              <button
                type="button"
                onClick={onStartTournament}
                className="mt-[calc(var(--u)*4.2)] w-full inline-flex items-center justify-center gap-[calc(var(--u)*1.6)] px-[calc(var(--u)*4)] py-[calc(var(--u)*2.8)] rounded-[calc(var(--u)*1.8)] bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-[calc(var(--u)*2.9)] transition-all cursor-pointer whitespace-nowrap shadow-[0_12px_32px_rgba(245,158,11,0.35)]"
              >
                <Play className="w-[calc(var(--u)*3)] h-[calc(var(--u)*3)] fill-current" />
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
            className="absolute inset-0 flex flex-col items-center justify-center p-[6%] text-center bg-[#070B14]/75 backdrop-blur-xs"
          >
            <div className="w-[72%] rounded-[calc(var(--u)*3)] bg-[#0F172A]/95 border border-white/12 p-[calc(var(--u)*5)] shadow-2xl">
              <h2 className="font-display text-[calc(var(--u)*6.2)] font-bold tracking-wide text-white leading-none">
                Match Paused
              </h2>
              <p className="mt-[calc(var(--u)*1.6)] text-[calc(var(--u)*2.4)] text-slate-400 font-mono-tabular">
                Match #{matchNumber} · {snapshot.remainingCount} Remaining
              </p>

              <div className="mt-[calc(var(--u)*4.2)] flex flex-col gap-[calc(var(--u)*2)]">
                <button
                  type="button"
                  onClick={onResume}
                  className="w-full inline-flex items-center justify-center gap-[calc(var(--u)*1.4)] px-[calc(var(--u)*3.5)] py-[calc(var(--u)*2.4)] rounded-[calc(var(--u)*1.6)] bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[calc(var(--u)*2.7)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-[calc(var(--u)*2.8)] h-[calc(var(--u)*2.8)] fill-current" />
                  <span>Resume Match</span>
                </button>
                <button
                  type="button"
                  onClick={onRestartMatch}
                  className="w-full inline-flex items-center justify-center gap-[calc(var(--u)*1.4)] px-[calc(var(--u)*3.5)] py-[calc(var(--u)*2.4)] rounded-[calc(var(--u)*1.6)] bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[calc(var(--u)*2.7)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-[calc(var(--u)*2.8)] h-[calc(var(--u)*2.8)]" />
                  <span>Restart Match</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CHAMPION_ANNOUNCED Overlay */}
      <AnimatePresence>
        {gameState === 'CHAMPION_ANNOUNCED' && championInfo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 flex flex-col items-center justify-end p-[3.5%] pb-[4.5%] bg-gradient-to-t from-[#070B14]/96 via-[#070B14]/55 to-transparent"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="w-full rounded-[calc(var(--u)*3)] bg-[#0F172A]/95 border border-amber-400/40 p-[calc(var(--u)*4.2)] text-center shadow-2xl"
            >
              <div className="inline-flex items-center gap-[calc(var(--u)*1.2)] text-amber-400 text-[calc(var(--u)*2.4)] font-semibold tracking-wide">
                <Trophy className="w-[calc(var(--u)*3)] h-[calc(var(--u)*3)]" />
                <span>Match #{matchNumber} Champion</span>
              </div>

              <div className="mt-[calc(var(--u)*2.5)] flex justify-center">
                <FlagBadge
                  flag={championInfo.winner}
                  className="!w-[calc(var(--u)*24)] !h-[calc(var(--u)*16)] !rounded-[calc(var(--u)*1.4)] ring-2 ring-amber-400/70 shadow-[0_0_32px_rgba(245,158,11,0.35)]"
                />
              </div>

              <h2 className="mt-[calc(var(--u)*2.5)] font-display text-[calc(var(--u)*6.4)] font-extrabold tracking-tight text-white leading-tight text-balance">
                {championInfo.winner.name}
              </h2>

              <div className="mt-[calc(var(--u)*1.2)] flex items-center justify-center gap-[calc(var(--u)*1.6)] text-[calc(var(--u)*2.4)] text-slate-300 font-mono-tabular">
                <span>
                  {championInfo.totalWins}{' '}
                  {championInfo.totalWins === 1 ? 'Title' : 'Titles'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{championInfo.durationSeconds}s</span>
              </div>

              <div className="mt-[calc(var(--u)*2.5)] pt-[calc(var(--u)*2.5)] border-t border-white/10 flex items-center justify-center gap-[calc(var(--u)*1.5)] text-[calc(var(--u)*2.2)] text-slate-400">
                <span>Runner-Up:</span>
                <FlagBadge
                  flag={championInfo.runnerUp}
                  className="!w-[calc(var(--u)*4.4)] !h-[calc(var(--u)*3)] !rounded-[calc(var(--u)*0.45)]"
                />
                <span className="text-slate-200 font-medium truncate max-w-[35%]">
                  {championInfo.runnerUp.name}
                </span>
              </div>

              {/* Auto-start countdown bar */}
              <div className="mt-[calc(var(--u)*3.2)]">
                <div className="flex items-center justify-between text-[calc(var(--u)*2.2)] mb-[calc(var(--u)*1.2)]">
                  <span className="text-slate-300">
                    Next match starting in{' '}
                    <span className="font-mono-tabular font-bold text-amber-400">
                      {countdownSeconds}s
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={onSkipCountdown}
                    className="inline-flex items-center gap-[calc(var(--u)*0.8)] text-amber-300 hover:text-amber-200 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Start Now</span>
                    <SkipForward className="w-[calc(var(--u)*2.6)] h-[calc(var(--u)*2.6)]" />
                  </button>
                </div>
                <div className="h-[calc(var(--u)*1.1)] w-full bg-slate-800 rounded-full overflow-hidden">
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

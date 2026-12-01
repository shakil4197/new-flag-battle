import { useEffect, useRef, useState } from 'react';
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
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ gameState, speed });
  const callbacksRef = useRef({ onSnapshot, onChampionCrowned });
  const [scale, setScale] = useState<number>(1);

  useEffect(() => {
    stateRef.current = { gameState, speed };
  }, [gameState, speed]);

  useEffect(() => {
    callbacksRef.current = { onSnapshot, onChampionCrowned };
  }, [onSnapshot, onChampionCrowned]);

  // Measure available container so the native 1080x1920 stage scales 1:1 in OBS Studio
  // and fits cleanly on any screen without ever adding side panels.
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateScale = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setScale(Math.min(w / OBS_WIDTH, h / OBS_HEIGHT));
      }
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    window.addEventListener('resize', updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, []);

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

    // Exact 1080x1920 native Full HD backing buffer for OBS Studio clarity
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

  const scaledW = Math.round(OBS_WIDTH * scale);
  const scaledH = Math.round(OBS_HEIGHT * scale);

  return (
    <div
      ref={wrapperRef}
      className="w-full h-full flex items-center justify-center overflow-hidden bg-[#070B14]"
    >
      {/* Scaled bounding box preserving exact 1080x1920 OBS Studio geometry */}
      <div
        style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
        className="relative shrink-0 overflow-hidden bg-[#070B14] select-none"
      >
        {/* Native 1080x1920 OBS Studio Broadcast Canvas & HUD */}
        <div
          style={{
            width: `${OBS_WIDTH}px`,
            height: `${OBS_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
          className="relative bg-[#070B14] overflow-hidden"
        >
          {/* 1080x1920 Live Battle Canvas */}
          <canvas
            ref={canvasRef}
            width={OBS_WIDTH}
            height={OBS_HEIGHT}
            className="w-[1080px] h-[1920px] block"
            aria-label="Flag Arena 250 live 1080 by 1920 elimination battle stage"
          />

          {/* Top Broadcast HUD (scaled cleanly for 1080x1920) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 px-8 pt-7 pb-12 bg-gradient-to-b from-[#070B14]/92 via-[#070B14]/60 to-transparent">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="font-display text-[42px] font-bold tracking-wide text-slate-100 leading-none">
                  MATCH #{matchNumber}
                </div>
                <div className="mt-3 flex items-center gap-4 text-[22px] text-slate-400 font-mono-tabular pointer-events-auto">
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
                      <VolumeX className="w-7 h-7 text-slate-500" />
                    ) : (
                      <Volume2 className="w-7 h-7" />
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
                        <Pause className="w-7 h-7" />
                      </button>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onOpenLeaderboard}
                    className="inline-flex items-center gap-2 text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
                    aria-label="Open leaderboard"
                    title="Open leaderboard"
                  >
                    <Trophy className="w-7 h-7" />
                    {leaderboardCount > 0 && <span>{leaderboardCount}</span>}
                  </button>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="flex items-baseline justify-end gap-2 font-mono-tabular">
                  <span
                    className={`text-[54px] font-bold leading-none ${
                      snapshot.remainingCount <= 16 ? 'text-amber-400' : 'text-white'
                    }`}
                  >
                    {snapshot.remainingCount}
                  </span>
                  <span className="text-[24px] text-slate-400">/ 250</span>
                </div>
                <div className="mt-2 text-[22px] text-slate-400 leading-none">
                  Flags Remaining
                </div>
              </div>
            </div>

            {/* Sleek Elimination Progress Bar */}
            <div className="mt-5 h-2 w-full bg-slate-800/80 rounded-full overflow-hidden">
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
                initial={{ opacity: 0, y: -24, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.96 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-x-0 top-[14%] flex justify-center px-8"
              >
                <div className="px-8 py-3 rounded-2xl bg-[#090E1A]/90 border-2 border-amber-400/50 shadow-[0_0_48px_rgba(245,158,11,0.3)]">
                  <span className="font-display text-[44px] font-extrabold tracking-wider text-amber-300 uppercase">
                    {snapshot.stageBanner}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Live Elimination Ticker or Finalists Strip inside 1080x1920 frame */}
          {gameState === 'PLAYING' && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 px-8 pb-8 pt-20 bg-gradient-to-t from-[#070B14]/96 via-[#070B14]/78 to-transparent">
              {isFinalists ? (
                <div>
                  <div className="mb-3 flex items-center justify-between text-[22px] font-medium text-amber-300">
                    <span>Final Contenders</span>
                    <span className="font-mono-tabular">{snapshot.remainingCount} Left</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {snapshot.remainingFlags.slice(0, 4).map((f) => (
                      <div
                        key={f.code}
                        className="flex items-center gap-4 px-5 py-3.5 rounded-2xl bg-slate-900/90 border border-amber-400/30"
                      >
                        <FlagBadge flag={f} size="md" />
                        <span className="text-[24px] font-semibold text-slate-100 truncate">
                          {f.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="mb-3 flex items-center justify-between text-[22px] text-slate-400">
                    <span>Recent Eliminations</span>
                    <span className="font-mono-tabular">{snapshot.eliminatedCount} Out</span>
                  </div>
                  <div className="space-y-2.5 min-h-[168px]">
                    <AnimatePresence initial={false} mode="popLayout">
                      {latestElims.length === 0 ? (
                        <div className="text-[24px] text-slate-500 py-4">
                          Waiting for first ring knockout...
                        </div>
                      ) : (
                        latestElims.map((ev) => (
                          <motion.div
                            key={ev.id}
                            layout
                            initial={{ opacity: 0, x: -24 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 24 }}
                            transition={{ duration: 0.18 }}
                            className="flex items-center justify-between gap-4 px-5 py-2.5 rounded-xl bg-slate-900/75 border border-white/8"
                          >
                            <div className="flex items-center gap-4 min-w-0">
                              <FlagBadge flag={ev.flag} size="md" />
                              <span className="text-[24px] font-medium text-slate-200 truncate">
                                {ev.flag.name}
                              </span>
                            </div>
                            <span className="text-[22px] font-mono-tabular text-rose-400 shrink-0">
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
                className="absolute inset-0 flex flex-col items-center justify-center p-12 text-center bg-[#070B14]/72 backdrop-blur-[4px]"
              >
                <div className="w-full max-w-[660px] rounded-[32px] bg-[#0F172A]/95 border border-white/12 p-12 shadow-2xl">
                  <div className="mx-auto mb-7 flex h-24 w-24 items-center justify-center rounded-3xl bg-amber-500/15 border border-amber-400/30 text-amber-400">
                    <Trophy className="w-12 h-12" />
                  </div>

                  <h1 className="font-display text-[80px] font-extrabold tracking-tight text-white leading-[1.02] text-balance">
                    Flag Arena 250
                  </h1>
                  <p className="mt-5 text-[28px] text-slate-300 leading-relaxed">
                    250 world flags clash inside a rotating elimination ring until one champion remains.
                  </p>

                  <div className="mt-8 pt-7 border-t border-white/10 text-[24px] text-slate-400 flex items-center justify-center gap-4">
                    <span>250 Nations</span>
                    <span aria-hidden="true">·</span>
                    <span>1080×1920</span>
                    <span aria-hidden="true">·</span>
                    <span>Auto-Cycling</span>
                  </div>

                  <button
                    type="button"
                    onClick={onStartTournament}
                    className="mt-10 w-full inline-flex items-center justify-center gap-4 px-10 py-6 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-[30px] transition-all cursor-pointer whitespace-nowrap shadow-[0_16px_48px_rgba(245,158,11,0.35)] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-amber-300"
                  >
                    <Play className="w-8 h-8 fill-current" />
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
                className="absolute inset-0 flex flex-col items-center justify-center p-12 text-center bg-[#070B14]/75 backdrop-blur-xs"
              >
                <div className="w-full max-w-[580px] rounded-[32px] bg-[#0F172A]/95 border border-white/12 p-12 shadow-2xl">
                  <h2 className="font-display text-[64px] font-bold tracking-wide text-white leading-none">
                    Match Paused
                  </h2>
                  <p className="mt-4 text-[26px] text-slate-400 font-mono-tabular">
                    Match #{matchNumber} · {snapshot.remainingCount} Remaining
                  </p>

                  <div className="mt-10 flex flex-col gap-5">
                    <button
                      type="button"
                      onClick={onResume}
                      className="w-full inline-flex items-center justify-center gap-3 px-8 py-5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[28px] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-7 h-7 fill-current" />
                      <span>Resume Match</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRestartMatch}
                      className="w-full inline-flex items-center justify-center gap-3 px-8 py-5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[28px] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-7 h-7" />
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
                className="absolute inset-0 flex flex-col items-center justify-end p-8 pb-12 bg-gradient-to-t from-[#070B14]/96 via-[#070B14]/55 to-transparent"
              >
                <motion.div
                  initial={{ opacity: 0, y: 48, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 24, scale: 0.96 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full rounded-[32px] bg-[#0F172A]/95 border-2 border-amber-400/40 p-10 text-center shadow-[0_32px_96px_rgba(0,0,0,0.7)]"
                >
                  <div className="inline-flex items-center gap-3 text-amber-400 text-[26px] font-semibold tracking-wide">
                    <Trophy className="w-8 h-8" />
                    <span>Match #{matchNumber} Champion</span>
                  </div>

                  <div className="mt-6 flex justify-center">
                    <FlagBadge
                      flag={championInfo.winner}
                      size="2xl"
                      className="ring-4 ring-amber-400/70 shadow-[0_0_56px_rgba(245,158,11,0.35)]"
                    />
                  </div>

                  <h2 className="mt-6 font-display text-[68px] font-extrabold tracking-tight text-white leading-tight text-balance">
                    {championInfo.winner.name}
                  </h2>

                  <div className="mt-3 flex items-center justify-center gap-4 text-[26px] text-slate-300 font-mono-tabular">
                    <span>
                      {championInfo.totalWins}{' '}
                      {championInfo.totalWins === 1 ? 'Title' : 'Titles'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{championInfo.durationSeconds}s</span>
                  </div>

                  <div className="mt-6 pt-6 border-t border-white/10 flex items-center justify-center gap-4 text-[24px] text-slate-400">
                    <span>Runner-Up:</span>
                    <FlagBadge flag={championInfo.runnerUp} size="md" />
                    <span className="text-slate-200 font-medium truncate max-w-[340px]">
                      {championInfo.runnerUp.name}
                    </span>
                  </div>

                  {/* Auto-start countdown bar */}
                  <div className="mt-8">
                    <div className="flex items-center justify-between text-[24px] mb-3">
                      <span className="text-slate-300">
                        Next match starting in{' '}
                        <span className="font-mono-tabular font-bold text-amber-400">
                          {countdownSeconds}s
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={onSkipCountdown}
                        className="inline-flex items-center gap-2 text-amber-300 hover:text-amber-200 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Start Now</span>
                        <SkipForward className="w-7 h-7" />
                      </button>
                    </div>
                    <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden">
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
      </div>
    </div>
  );
}

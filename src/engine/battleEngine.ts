import { WORLD_FLAGS } from '../data/flags';
import { ArenaSnapshot, EliminationEvent, FlagCountry, GameSpeed } from '../types/game';
import { getCircleFlagSprite } from '../utils/flagRenderer';
import { soundFX } from '../utils/soundEffects';

export const STAGE_WIDTH = 540;
export const STAGE_HEIGHT = 960;
const ARENA_CX = STAGE_WIDTH * 0.5;
const ARENA_CY = STAGE_HEIGHT * 0.505;
const BASE_INNER_RADIUS = 178;
const RING_GAP_SPACING = 64; // Outer ring sits 64 logical px (128px on 1080x1920) outside inner ring

interface ActiveFlagEntity {
  flag: FlagCountry;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  vr: number;
  ringZone: 'inner' | 'between';
  eliminated: boolean;
  fadeAlpha: number;
  trail: Array<{ x: number; y: number }>;
  hitFlash: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'confetti';
  angle: number;
  spin: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
}

interface FloatingTag {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  alpha: number;
}

export interface BattleCallbacks {
  onSnapshot: (snapshot: ArenaSnapshot) => void;
  onChampionCrowned: (winner: FlagCountry, runnerUp: FlagCountry, durationSeconds: number) => void;
}

function normalizeAngle(a: number): number {
  let res = a % (Math.PI * 2);
  if (res < 0) res += Math.PI * 2;
  return res;
}

function angleDiff(a: number, b: number): number {
  let d = normalizeAngle(a - b);
  if (d > Math.PI) d -= Math.PI * 2;
  return d;
}

function shuffleFlags(items: FlagCountry[]): FlagCountry[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class BattleEngine {
  private entities: ActiveFlagEntity[] = [];
  private eliminatedFlying: ActiveFlagEntity[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private floatingTags: FloatingTag[] = [];

  // Dual counter-rotating concentric rings
  private innerRingAngle: number = Math.PI * 0.5;
  private outerRingAngle: number = -Math.PI * 0.5;
  private innerRadius: number = BASE_INNER_RADIUS;
  private targetInnerRadius: number = BASE_INNER_RADIUS;
  private outerRadius: number = BASE_INNER_RADIUS + RING_GAP_SPACING;
  private innerBreachHalfAngle: number = 0.16;
  private outerBreachHalfAngle: number = 0.15;

  private elapsedSeconds: number = 0;
  private pulseTimer: number = 0;
  private timeSinceLastElim: number = 0;
  private stageBanner: string | null = null;
  private stageBannerTimer: number = 0;
  private reachedMilestones = new Set<number>();

  private recentEliminations: EliminationEvent[] = [];
  private elimIdCounter: number = 0;
  private lastRunnerUp: FlagCountry | null = null;
  private championEntity: ActiveFlagEntity | null = null;
  private championCelebrationMode: boolean = false;
  private fireworkTimer: number = 0;

  private isIdlePreview: boolean = true;
  private snapshotTimer: number = 0;
  private callbacks: BattleCallbacks;

  constructor(callbacks: BattleCallbacks) {
    this.callbacks = callbacks;
    this.initEntities(true);
  }

  public initEntities(idlePreview: boolean): void {
    this.isIdlePreview = idlePreview;
    this.championCelebrationMode = false;
    this.championEntity = null;
    this.lastRunnerUp = null;
    this.eliminatedFlying = [];
    this.particles = [];
    this.shockwaves = [];
    this.floatingTags = [];
    this.recentEliminations = [];
    this.elapsedSeconds = 0;
    this.pulseTimer = 0;
    this.timeSinceLastElim = 0;
    this.stageBanner = null;
    this.stageBannerTimer = 0;
    this.reachedMilestones.clear();

    this.innerRadius = BASE_INNER_RADIUS;
    this.targetInnerRadius = BASE_INNER_RADIUS;
    this.outerRadius = BASE_INNER_RADIUS + RING_GAP_SPACING;
    this.innerRingAngle = Math.random() * Math.PI * 2;
    this.outerRingAngle = normalizeAngle(this.innerRingAngle + Math.PI);
    this.innerBreachHalfAngle = 0.16;
    this.outerBreachHalfAngle = 0.15;

    const shuffled = shuffleFlags(WORLD_FLAGS);
    const total = shuffled.length;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const spawnRadiusMax = BASE_INNER_RADIUS - 16;

    this.entities = shuffled.map((flag, i) => {
      const rDist = Math.sqrt((i + 0.5) / total) * spawnRadiusMax;
      const theta = i * goldenAngle;
      const x = ARENA_CX + Math.cos(theta) * rDist;
      const y = ARENA_CY + Math.sin(theta) * rDist;

      const speed = 135 + Math.random() * 165;
      const vAngle = Math.random() * Math.PI * 2;
      return {
        flag,
        x,
        y,
        vx: Math.cos(vAngle) * speed,
        vy: Math.sin(vAngle) * speed,
        radius: 8.8,
        rotation: (Math.random() - 0.5) * 0.4,
        vr: (Math.random() - 0.5) * 2.5,
        ringZone: 'inner',
        eliminated: false,
        fadeAlpha: 1,
        trail: [],
        hitFlash: 0,
      };
    });

    this.emitSnapshot();
  }

  public startNewMatch(): void {
    this.initEntities(false);
    this.triggerShockwave(ARENA_CX, ARENA_CY, this.outerRadius * 1.08, '#F59E0B', 3.5);
  }

  private getTargetFlagRadius(remaining: number): number {
    if (remaining > 180) return 8.8;
    if (remaining > 100) return 10.6;
    if (remaining > 50) return 13.0;
    if (remaining > 20) return 16.5;
    if (remaining > 8) return 20.5;
    if (remaining > 2) return 24.5;
    if (remaining === 2) return 28.0;
    return 52;
  }

  private getTargetInnerRadius(remaining: number): number {
    if (remaining > 120) return BASE_INNER_RADIUS;
    if (remaining > 40) return 166;
    if (remaining > 16) return 152;
    if (remaining > 4) return 140;
    return 128;
  }

  private triggerShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    lineWidth: number = 2.5
  ) {
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color,
      alpha: 0.9,
      lineWidth,
    });
  }

  private spawnKnockoutBurst(x: number, y: number, flag: FlagCountry, isLateStage: boolean) {
    const count = isLateStage ? 28 : 14;
    const palette = [...flag.colors, '#F8FAFC', '#F59E0B'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (isLateStage ? 120 : 80) + Math.random() * (isLateStage ? 220 : 150);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: isLateStage ? 3.5 + Math.random() * 4 : 2.3 + Math.random() * 2.8,
        color: palette[i % palette.length],
        alpha: 1,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        shape: isLateStage && i % 2 === 0 ? 'confetti' : 'circle',
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 12,
      });
    }
    this.triggerShockwave(x, y, isLateStage ? 66 : 38, flag.colors[0] ?? '#EF4444', isLateStage ? 3 : 2);
    this.floatingTags.push({
      x,
      y,
      vy: -40,
      text: `${flag.code} OUT`,
      color: isLateStage ? '#FBBF24' : '#FCA5A5',
      alpha: 1,
    });
  }

  private spawnBorderSparks(x: number, y: number, color: string) {
    if (this.particles.length > 260) return;
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 1.8 + Math.random() * 1.8,
        color,
        alpha: 0.95,
        life: 0,
        maxLife: 0.24 + Math.random() * 0.16,
        shape: 'circle',
        angle: 0,
        spin: 0,
      });
    }
  }

  private spawnClashSparks(x: number, y: number, colorA: string, colorB: string) {
    if (this.particles.length > 260) return;
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 90;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 1.8 + Math.random() * 1.6,
        color: i % 2 === 0 ? colorA : colorB,
        alpha: 0.9,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.16,
        shape: 'circle',
        angle: 0,
        spin: 0,
      });
    }
  }

  private spawnChampionFirework(flag: FlagCountry) {
    const fx = ARENA_CX + (Math.random() - 0.5) * 320;
    const fy = ARENA_CY + (Math.random() - 0.5) * 380;
    const palette = [...flag.colors, '#F59E0B', '#FDE68A', '#FFFFFF'];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 70 + Math.random() * 190;
      this.particles.push({
        x: fx,
        y: fy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + Math.random() * 4.5,
        color: palette[i % palette.length],
        alpha: 1,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.7,
        shape: i % 2 === 0 ? 'confetti' : 'circle',
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 10,
      });
    }
    this.triggerShockwave(fx, fy, 88, palette[0], 2.5);
  }

  public update(rawDt: number, speed: GameSpeed, paused: boolean): void {
    const dtClamped = Math.min(rawDt, 0.04);

    if (this.championCelebrationMode && this.championEntity) {
      this.updateVisualEffects(dtClamped);
      this.fireworkTimer += dtClamped;
      if (this.fireworkTimer >= 0.55) {
        this.fireworkTimer = 0;
        this.spawnChampionFirework(this.championEntity.flag);
      }
      this.championEntity.x += (ARENA_CX - this.championEntity.x) * Math.min(1, dtClamped * 5);
      this.championEntity.y += (ARENA_CY - this.championEntity.y) * Math.min(1, dtClamped * 5);
      this.championEntity.radius += (54 - this.championEntity.radius) * Math.min(1, dtClamped * 5);
      this.championEntity.rotation *= 0.92;
      this.innerRingAngle = normalizeAngle(this.innerRingAngle + dtClamped * 0.65);
      this.outerRingAngle = normalizeAngle(this.outerRingAngle - dtClamped * 0.55);
      return;
    }

    if (paused) return;

    const subSteps = speed;
    const stepDt = dtClamped;

    for (let s = 0; s < subSteps; s++) {
      this.stepPhysics(stepDt);
      if (this.championCelebrationMode) break;
    }

    this.snapshotTimer += dtClamped;
    if (this.snapshotTimer >= 0.12) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }
  }

  private stepPhysics(dt: number): void {
    const remaining = this.entities.length;

    if (!this.isIdlePreview) {
      this.elapsedSeconds += dt;
      this.timeSinceLastElim += dt;
    }

    if (this.stageBannerTimer > 0) {
      this.stageBannerTimer -= dt;
      if (this.stageBannerTimer <= 0) {
        this.stageBanner = null;
      }
    }

    // Smoothly adjust inner & outer concentric rings
    this.targetInnerRadius = this.isIdlePreview
      ? BASE_INNER_RADIUS
      : this.getTargetInnerRadius(remaining);
    this.innerRadius += (this.targetInnerRadius - this.innerRadius) * Math.min(1, dt * 2.2);
    this.outerRadius = this.innerRadius + RING_GAP_SPACING;

    const targetFlagR = this.isIdlePreview ? 8.8 : this.getTargetFlagRadius(remaining);

    // Tight, suspenseful gap widths on both rings
    const baseInnerBreach =
      remaining > 150
        ? 0.175
        : remaining > 60
          ? 0.19
          : remaining > 16
            ? 0.215
            : remaining > 4
              ? 0.24
              : 0.27;
    const baseOuterBreach =
      remaining > 150
        ? 0.155
        : remaining > 60
          ? 0.17
          : remaining > 16
            ? 0.195
            : remaining > 4
              ? 0.22
              : 0.25;

    const stallBoost = this.isIdlePreview
      ? 0
      : Math.min(0.16, Math.max(0, (this.timeSinceLastElim - 4.0) * 0.03));

    this.innerBreachHalfAngle = baseInnerBreach + stallBoost;
    this.outerBreachHalfAngle = baseOuterBreach + stallBoost;

    // Counter-rotating ring speeds: inner rotates CLOCKWISE (+), outer rotates COUNTER-CLOCKWISE (-)
    const innerSpinSpeed = remaining <= 16 ? 1.55 : 1.2;
    const outerSpinSpeed = remaining <= 16 ? -1.32 : -0.98;
    this.innerRingAngle = normalizeAngle(this.innerRingAngle + innerSpinSpeed * dt);
    this.outerRingAngle = normalizeAngle(this.outerRingAngle + outerSpinSpeed * dt);

    // Occasional soft upward pop wave to keep balls lively
    this.pulseTimer += dt;
    const pulseInterval = remaining <= 16 ? 2.6 : 3.8;
    let triggerPulse = false;
    if (this.pulseTimer >= pulseInterval) {
      this.pulseTimer = 0;
      triggerPulse = true;
      if (!this.isIdlePreview) {
        this.triggerShockwave(ARENA_CX, ARENA_CY, this.innerRadius, 'rgba(56, 189, 248, 0.3)', 2);
      }
    }

    // Stronger downward gravity ("more droppy") + higher velocity cap for big juicy border bounces
    const gravity = remaining <= 4 ? 390 : 470;
    const maxSpeed = remaining <= 16 ? 540 : 490;

    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      e.radius += (targetFlagR - e.radius) * Math.min(1, dt * 3.5);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      // Strong droppy gravity
      e.vy += gravity * dt;

      if (triggerPulse) {
        const kickY = -(110 + Math.random() * 90);
        const kickX = (Math.random() - 0.5) * 140;
        e.vx += kickX;
        e.vy += kickY;
      }

      // Final 2 gentle duel engagement so they collide actively
      if (!this.isIdlePreview && remaining === 2) {
        const other = this.entities[i === 0 ? 1 : 0];
        const dx = other.x - e.x;
        const dy = other.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.vx += (dx / d) * 42 * dt;
        e.vy += (dy / d) * 42 * dt;
      }

      // Cap extreme speeds cleanly while letting gravity freely accelerate drops
      const spd = Math.hypot(e.vx, e.vy);
      if (spd > maxSpeed) {
        const scale = maxSpeed / spd;
        e.vx *= scale;
        e.vy *= scale;
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.rotation += e.vr * dt;

      if (remaining <= 24) {
        e.trail.push({ x: e.x, y: e.y });
        if (e.trail.length > 7) e.trail.shift();
      } else if (e.trail.length > 0) {
        e.trail.length = 0;
      }
    }

    // Spatial hash grid for O(N) ball-to-ball elastic collisions
    const cellSize = Math.max(22, targetFlagR * 2.4);
    const grid = new Map<number, number[]>();

    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      const gx = Math.floor(e.x / cellSize);
      const gy = Math.floor(e.y / cellSize);
      const key = (gx + 500) * 1000 + (gy + 500);
      let bucket = grid.get(key);
      if (!bucket) {
        bucket = [];
        grid.set(key, bucket);
      }
      bucket.push(i);
    }

    for (let i = 0; i < this.entities.length; i++) {
      const a = this.entities[i];
      const gx = Math.floor(a.x / cellSize);
      const gy = Math.floor(a.y / cellSize);

      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const key = (gx + ox + 500) * 1000 + (gy + oy + 500);
          const bucket = grid.get(key);
          if (!bucket) continue;

          for (let bIdx = 0; bIdx < bucket.length; bIdx++) {
            const j = bucket[bIdx];
            if (j <= i) continue;
            const b = this.entities[j];

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minDist = a.radius + b.radius;
            const distSq = dx * dx + dy * dy;

            if (distSq < minDist * minDist && distSq > 0.0001) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minDist - dist) * 0.52;

              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * nx + rvy * ny;

              if (velAlongNormal < 0) {
                const restitution = remaining <= 16 ? 1.02 : 0.96;
                const impulse = (-(1 + restitution) * velAlongNormal) * 0.5;
                a.vx -= impulse * nx;
                a.vy -= impulse * ny;
                b.vx += impulse * nx;
                b.vy += impulse * ny;

                a.vr = Math.max(-6, Math.min(6, a.vr + (Math.random() - 0.5) * 1.6));
                b.vr = Math.max(-6, Math.min(6, b.vr + (Math.random() - 0.5) * 1.6));

                const impactMag = Math.abs(velAlongNormal);
                if (!this.isIdlePreview && impactMag > 165) {
                  a.hitFlash = 0.55;
                  b.hitFlash = 0.55;
                  this.spawnClashSparks(
                    (a.x + b.x) * 0.5,
                    (a.y + b.y) * 0.5,
                    a.flag.colors[0] ?? '#FFFFFF',
                    b.flag.colors[0] ?? '#F59E0B'
                  );
                  if (remaining <= 28) {
                    soundFX.playClash(Math.min(1, impactMag / 360));
                  }
                }
              }
            }
          }
        }
      }
    }

    // Dual-Border Wall Bounce & Two-Ring Elimination Check
    const survivors: ActiveFlagEntity[] = [];
    const ringWallThickness = 4;

    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      const dx = e.x - ARENA_CX;
      const dy = e.y - ARENA_CY;
      const dist = Math.hypot(dx, dy) || 0.001;
      const nx = dx / dist;
      const ny = dy / dist;
      const angle = Math.atan2(dy, dx);

      const inInnerGap = !this.isIdlePreview && Math.abs(angleDiff(angle, this.innerRingAngle)) < this.innerBreachHalfAngle;
      const inOuterGap = !this.isIdlePreview && Math.abs(angleDiff(angle, this.outerRingAngle)) < this.outerBreachHalfAngle;

      if (e.ringZone === 'inner') {
        // Check contact with Inner Ring wall
        if (dist + e.radius >= this.innerRadius) {
          if (inInnerGap) {
            // Passed through Inner Ring gap -> enters outer track between both borders!
            if (dist > this.innerRadius + e.radius * 0.15) {
              e.ringZone = 'between';
              e.hitFlash = 0.7;
              this.spawnBorderSparks(e.x, e.y, '#38BDF8');
              soundFX.playRingPass();
            }
          } else {
            // SUPER BOUNCY rebound off Inner Ring border!
            e.x = ARENA_CX + nx * (this.innerRadius - e.radius);
            e.y = ARENA_CY + ny * (this.innerRadius - e.radius);

            const dot = e.vx * nx + e.vy * ny;
            if (dot > 0) {
              const wallRestitution = 1.12;
              e.vx -= (1 + wallRestitution) * dot * nx;
              e.vy -= (1 + wallRestitution) * dot * ny;

              // Guarantee a lively bouncy pop inward off the border so balls bounce high instead of rolling!
              const inwardSpeed = -(e.vx * nx + e.vy * ny);
              const minBouncePop = 240 + Math.random() * 85;
              if (inwardSpeed < minBouncePop) {
                const boost = minBouncePop - inwardSpeed;
                e.vx -= nx * boost;
                e.vy -= ny * boost;
              }
              // Small random angular scatter keeps drops chaotic and exciting
              const scatter = (Math.random() - 0.5) * 95;
              e.vx += -ny * scatter;
              e.vy += nx * scatter;
              e.vr = (Math.random() - 0.5) * 7;

              if (!this.isIdlePreview && dot > 75) {
                e.hitFlash = 0.45;
                this.spawnBorderSparks(
                  ARENA_CX + nx * this.innerRadius,
                  ARENA_CY + ny * this.innerRadius,
                  '#38BDF8'
                );
                soundFX.playBorderBounce(Math.min(1, dot / 340), false);
              }
            }
          }
        }
      } else {
        // Ball is in 'between' zone (between Inner Ring and Outer Ring)

        // 1. Check collision with EXTERIOR of Inner Ring
        const innerOuterLimit = this.innerRadius + ringWallThickness + e.radius;
        if (dist < innerOuterLimit) {
          if (inInnerGap && dist < this.innerRadius - e.radius * 0.15) {
            // Lucky save! Bounced back into the inner circle through the inner gap
            e.ringZone = 'inner';
          } else if (!inInnerGap) {
            e.x = ARENA_CX + nx * innerOuterLimit;
            e.y = ARENA_CY + ny * innerOuterLimit;

            const dot = e.vx * nx + e.vy * ny; // negative when moving inward toward inner ring
            if (dot < 0) {
              const wallRestitution = 1.1;
              e.vx -= (1 + wallRestitution) * dot * nx;
              e.vy -= (1 + wallRestitution) * dot * ny;

              const outwardSpeed = e.vx * nx + e.vy * ny;
              const minPop = 190 + Math.random() * 65;
              if (outwardSpeed < minPop) {
                const boost = minPop - outwardSpeed;
                e.vx += nx * boost;
                e.vy += ny * boost;
              }
              if (!this.isIdlePreview && Math.abs(dot) > 70) {
                soundFX.playBorderBounce(Math.min(1, Math.abs(dot) / 320), false);
              }
            }
          }
        }

        // 2. Check collision or ELIMINATION at Outer Ring
        if (dist + e.radius >= this.outerRadius) {
          if (inOuterGap) {
            // Crossed BOTH borders -> ELIMINATED!
            if (dist > this.outerRadius - e.radius * 0.1 && this.entities.length > 1) {
              e.eliminated = true;
              e.vx = nx * 290 + e.vx * 0.35;
              e.vy = ny * 290 + e.vy * 0.35;
              e.vr = (Math.random() > 0.5 ? 1 : -1) * 10;
              this.eliminatedFlying.push(e);

              const newRemaining = this.entities.length - 1 - (i - survivors.length);
              const isLateStage = newRemaining <= 16;
              this.spawnKnockoutBurst(e.x, e.y, e.flag, isLateStage);
              soundFX.playKnockout(newRemaining);
              this.timeSinceLastElim = 0;
              this.lastRunnerUp = e.flag;

              this.elimIdCounter += 1;
              this.recentEliminations.unshift({
                id: this.elimIdCounter,
                flag: e.flag,
                rank: newRemaining + 1,
                timestamp: Date.now(),
              });
              if (this.recentEliminations.length > 6) {
                this.recentEliminations.pop();
              }
              continue;
            }
          } else {
            // SUPER BOUNCY rebound off Outer Ring border!
            e.x = ARENA_CX + nx * (this.outerRadius - e.radius);
            e.y = ARENA_CY + ny * (this.outerRadius - e.radius);

            const dot = e.vx * nx + e.vy * ny;
            if (dot > 0) {
              const wallRestitution = 1.14;
              e.vx -= (1 + wallRestitution) * dot * nx;
              e.vy -= (1 + wallRestitution) * dot * ny;

              const inwardSpeed = -(e.vx * nx + e.vy * ny);
              const minBouncePop = 250 + Math.random() * 85;
              if (inwardSpeed < minBouncePop) {
                const boost = minBouncePop - inwardSpeed;
                e.vx -= nx * boost;
                e.vy -= ny * boost;
              }
              const scatter = (Math.random() - 0.5) * 110;
              e.vx += -ny * scatter;
              e.vy += nx * scatter;
              e.vr = (Math.random() - 0.5) * 8;

              if (!this.isIdlePreview && dot > 70) {
                e.hitFlash = 0.5;
                this.spawnBorderSparks(
                  ARENA_CX + nx * this.outerRadius,
                  ARENA_CY + ny * this.outerRadius,
                  '#F97316'
                );
                soundFX.playBorderBounce(Math.min(1, dot / 340), true);
              }
            }
          }
        }
      }

      survivors.push(e);
    }

    this.entities = survivors;

    // Check stage milestones
    if (!this.isIdlePreview) {
      const rem = this.entities.length;
      if (rem <= 64 && rem > 16 && !this.reachedMilestones.has(64)) {
        this.reachedMilestones.add(64);
        this.stageBanner = 'Final 64';
        this.stageBannerTimer = 2.0;
        this.triggerShockwave(ARENA_CX, ARENA_CY, this.outerRadius * 1.1, '#38BDF8', 3);
      } else if (rem <= 16 && rem > 4 && !this.reachedMilestones.has(16)) {
        this.reachedMilestones.add(16);
        this.stageBanner = 'Final 16';
        this.stageBannerTimer = 2.4;
        soundFX.playStageAlert(false);
        this.triggerShockwave(ARENA_CX, ARENA_CY, this.outerRadius * 1.15, '#F59E0B', 4);
      } else if (rem <= 4 && rem > 2 && !this.reachedMilestones.has(4)) {
        this.reachedMilestones.add(4);
        this.stageBanner = 'Final 4';
        this.stageBannerTimer = 2.4;
        soundFX.playStageAlert(false);
        this.triggerShockwave(ARENA_CX, ARENA_CY, this.outerRadius * 1.2, '#F59E0B', 4.5);
      } else if (rem === 2 && !this.reachedMilestones.has(2)) {
        this.reachedMilestones.add(2);
        this.stageBanner = 'Championship Duel';
        this.stageBannerTimer = 3.0;
        soundFX.playStageAlert(true);
        this.triggerShockwave(ARENA_CX, ARENA_CY, this.outerRadius * 1.25, '#FBBF24', 5);
      } else if (rem === 1 && !this.championCelebrationMode) {
        this.championCelebrationMode = true;
        this.championEntity = this.entities[0];
        this.stageBanner = null;
        const winner = this.entities[0].flag;
        const runnerUp = this.lastRunnerUp ?? WORLD_FLAGS[0];
        soundFX.playChampionFanfare();
        this.spawnChampionFirework(winner);
        this.spawnChampionFirework(winner);
        this.emitSnapshot();
        this.callbacks.onChampionCrowned(winner, runnerUp, Math.max(1, Math.round(this.elapsedSeconds)));
      }
    }

    this.updateVisualEffects(dt);
  }

  private updateVisualEffects(dt: number): void {
    for (let i = this.eliminatedFlying.length - 1; i >= 0; i--) {
      const f = this.eliminatedFlying[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 320 * dt;
      f.rotation += f.vr * dt;
      f.fadeAlpha -= dt * 1.5;
      if (f.fadeAlpha <= 0) {
        this.eliminatedFlying.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      if (p.shape === 'confetti') {
        p.vy += 120 * dt;
        p.angle += p.spin * dt;
      }
      p.alpha = 1 - p.life / p.maxLife;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 6.5) + 40 * dt;
      sw.alpha -= dt * 1.75;
      if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.floatingTags.length - 1; i >= 0; i--) {
      const t = this.floatingTags[i];
      t.y += t.vy * dt;
      t.alpha -= dt * 1.35;
      if (t.alpha <= 0) {
        this.floatingTags.splice(i, 1);
      }
    }
  }

  private emitSnapshot(): void {
    this.callbacks.onSnapshot({
      remainingFlags: this.entities.map((e) => e.flag),
      remainingCount: this.entities.length,
      eliminatedCount: WORLD_FLAGS.length - this.entities.length,
      recentEliminations: [...this.recentEliminations],
      stageBanner: this.stageBanner,
      elapsedSeconds: this.elapsedSeconds,
    });
  }

  private drawRing(
    ctx: CanvasRenderingContext2D,
    radius: number,
    gapAngle: number,
    gapHalf: number,
    strokeColor: string,
    glowColor: string,
    gateColor: string,
    lineWidth: number
  ): void {
    const startArc = gapAngle + gapHalf;
    const endArc = gapAngle + Math.PI * 2 - gapHalf;

    // Dashed breach danger arc
    if (!this.isIdlePreview && !this.championCelebrationMode) {
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(ARENA_CX, ARENA_CY, radius, gapAngle - gapHalf, gapAngle + gapHalf);
      ctx.stroke();
      ctx.restore();
    }

    // Main glowing ring arc
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    if (this.championCelebrationMode || this.isIdlePreview) {
      ctx.arc(ARENA_CX, ARENA_CY, radius, 0, Math.PI * 2);
    } else {
      ctx.arc(ARENA_CX, ARENA_CY, radius, startArc, endArc);
    }
    ctx.stroke();

    // Crisp bright inner core stroke
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (this.championCelebrationMode || this.isIdlePreview) {
      ctx.arc(ARENA_CX, ARENA_CY, radius, 0, Math.PI * 2);
    } else {
      ctx.arc(ARENA_CX, ARENA_CY, radius, startArc, endArc);
    }
    ctx.stroke();
    ctx.restore();

    // Glowing Gatepost beacons on either side of the gap
    if (!this.isIdlePreview && !this.championCelebrationMode) {
      for (const ga of [startArc, endArc]) {
        const gx = ARENA_CX + Math.cos(ga) * radius;
        const gy = ARENA_CY + Math.sin(ga) * radius;
        ctx.save();
        ctx.fillStyle = gateColor;
        ctx.shadowColor = gateColor;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(gx, gy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // 1. Deep Arena Studio Backdrop
    const bgGrad = ctx.createRadialGradient(
      ARENA_CX,
      ARENA_CY,
      20,
      ARENA_CX,
      ARENA_CY,
      STAGE_HEIGHT * 0.65
    );
    bgGrad.addColorStop(0, '#13203A');
    bgGrad.addColorStop(0.55, '#0C1426');
    bgGrad.addColorStop(1, '#070B14');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    // Subtle outer track zone shading between Inner Ring and Outer Ring
    const remaining = this.entities.length;
    const isFinalShowdown = !this.isIdlePreview && remaining <= 16;
    const isFinalTwo = !this.isIdlePreview && remaining <= 2;

    ctx.save();
    ctx.fillStyle = 'rgba(249, 115, 22, 0.055)';
    ctx.beginPath();
    ctx.arc(ARENA_CX, ARENA_CY, this.outerRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Inner arena floor disc glow
    const floorGrad = ctx.createRadialGradient(
      ARENA_CX,
      ARENA_CY,
      10,
      ARENA_CX,
      ARENA_CY,
      this.innerRadius
    );
    if (this.championCelebrationMode) {
      floorGrad.addColorStop(0, 'rgba(245, 158, 11, 0.24)');
      floorGrad.addColorStop(1, 'rgba(15, 23, 42, 0.7)');
    } else if (isFinalTwo) {
      floorGrad.addColorStop(0, 'rgba(245, 158, 11, 0.16)');
      floorGrad.addColorStop(1, 'rgba(15, 23, 42, 0.72)');
    } else {
      floorGrad.addColorStop(0, 'rgba(30, 41, 59, 0.55)');
      floorGrad.addColorStop(1, 'rgba(10, 15, 28, 0.82)');
    }
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.arc(ARENA_CX, ARENA_CY, this.innerRadius, 0, Math.PI * 2);
    ctx.fill();

    // 2. Shockwaves
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3A. INNER RING (Clockwise — Cyan-Blue -> Gold in Final 16)
    const innerColor = this.championCelebrationMode
      ? '#F59E0B'
      : isFinalShowdown
        ? '#FBBF24'
        : '#38BDF8';
    const innerGlow = this.championCelebrationMode || isFinalShowdown ? '#F59E0B' : '#0EA5E9';
    this.drawRing(
      ctx,
      this.innerRadius,
      this.innerRingAngle,
      this.innerBreachHalfAngle,
      innerColor,
      innerGlow,
      '#EF4444',
      6
    );

    // 3B. OUTER RING (Counter-Clockwise — Vibrant Orange-Red -> Radiant Gold)
    const outerColor = this.championCelebrationMode
      ? '#FBBF24'
      : isFinalTwo
        ? '#EF4444'
        : '#F97316';
    const outerGlow = this.championCelebrationMode
      ? '#F59E0B'
      : isFinalTwo
        ? '#EF4444'
        : '#EA580C';
    this.drawRing(
      ctx,
      this.outerRadius,
      this.outerRingAngle,
      this.outerBreachHalfAngle,
      outerColor,
      outerGlow,
      '#F43F5E',
      6.5
    );

    // 4. Flying eliminated flags
    for (const f of this.eliminatedFlying) {
      const sprite = getCircleFlagSprite(f.flag);
      const drawR = f.radius * (0.65 + f.fadeAlpha * 0.35);
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.fadeAlpha);
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rotation);
      ctx.drawImage(sprite, -drawR, -drawR, drawR * 2, drawR * 2);
      ctx.restore();
    }

    // 5. Active Surviving Flags
    const showLabels = !this.isIdlePreview && remaining <= 16 && !this.championCelebrationMode;

    for (const e of this.entities) {
      if (e.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = e.flag.colors[0] ?? '#38BDF8';
        ctx.lineCap = 'round';
        for (let t = 1; t < e.trail.length; t++) {
          const frac = t / e.trail.length;
          ctx.globalAlpha = frac * 0.35;
          ctx.lineWidth = e.radius * frac * 0.75;
          ctx.beginPath();
          ctx.moveTo(e.trail[t - 1].x, e.trail[t - 1].y);
          ctx.lineTo(e.trail[t].x, e.trail[t].y);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (this.championCelebrationMode && e === this.championEntity) {
        ctx.save();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 4;
        ctx.shadowColor = '#F59E0B';
        ctx.shadowBlur = 28;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const sprite = getCircleFlagSprite(e.flag);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.rotation);
      ctx.drawImage(sprite, -e.radius, -e.radius, e.radius * 2, e.radius * 2);

      if (e.hitFlash > 0) {
        ctx.globalAlpha = e.hitFlash * 0.55;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (showLabels) {
        ctx.save();
        ctx.font =
          remaining <= 4
            ? '700 13px "Plus Jakarta Sans", sans-serif'
            : '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const label = remaining <= 4 ? e.flag.name : e.flag.code;
        const textW = ctx.measureText(label).width;
        const py = e.y + e.radius + 4;
        ctx.fillStyle = 'rgba(9, 14, 26, 0.82)';
        ctx.fillRect(e.x - textW / 2 - 5, py - 1, textW + 10, remaining <= 4 ? 17 : 15);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(label, e.x, py + 1);
        ctx.restore();
      }
    }

    // 6. Particles & Confetti
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      if (p.shape === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. Floating KO Tags
    for (const tag of this.floatingTags) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, tag.alpha);
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = tag.color;
      ctx.fillText(tag.text, tag.x, tag.y);
      ctx.restore();
    }

    ctx.restore();
  }
}

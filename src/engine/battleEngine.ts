import { WORLD_FLAGS } from '../data/flags';
import { ArenaSnapshot, EliminationEvent, FlagCountry, GameSpeed } from '../types/game';
import { getCircleFlagSprite } from '../utils/flagRenderer';
import { soundFX } from '../utils/soundEffects';

export const STAGE_WIDTH = 540;
export const STAGE_HEIGHT = 960;
const ARENA_CX = STAGE_WIDTH * 0.5;
const ARENA_CY = STAGE_HEIGHT * 0.505;
const BASE_ARENA_RADIUS = 228;

interface ActiveFlagEntity {
  flag: FlagCountry;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  vr: number;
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

  private ringAngle: number = -Math.PI / 2;
  private ringRadius: number = BASE_ARENA_RADIUS;
  private targetRingRadius: number = BASE_ARENA_RADIUS;
  private breachHalfAngle: number = 0.13; // ~15 deg tight opening initially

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
    this.ringRadius = BASE_ARENA_RADIUS;
    this.targetRingRadius = BASE_ARENA_RADIUS;
    this.ringAngle = Math.random() * Math.PI * 2;
    this.breachHalfAngle = 0.13;

    const shuffled = shuffleFlags(WORLD_FLAGS);
    const total = shuffled.length;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const spawnRadiusMax = BASE_ARENA_RADIUS - 18;

    this.entities = shuffled.map((flag, i) => {
      // Uniform Vogel spiral distribution inside the circle
      const rDist = Math.sqrt((i + 0.5) / total) * spawnRadiusMax;
      const theta = i * goldenAngle;
      const x = ARENA_CX + Math.cos(theta) * rDist;
      const y = ARENA_CY + Math.sin(theta) * rDist;

      const speed = 120 + Math.random() * 145;
      const vAngle = Math.random() * Math.PI * 2;
      return {
        flag,
        x,
        y,
        vx: Math.cos(vAngle) * speed,
        vy: Math.sin(vAngle) * speed,
        radius: 10.2,
        rotation: (Math.random() - 0.5) * 0.4,
        vr: (Math.random() - 0.5) * 2.2,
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
    this.triggerShockwave(ARENA_CX, ARENA_CY, BASE_ARENA_RADIUS * 1.15, '#F59E0B', 3.5);
  }

  private getTargetFlagRadius(remaining: number): number {
    if (remaining > 180) return 10.2;
    if (remaining > 100) return 12.2;
    if (remaining > 50) return 15.2;
    if (remaining > 20) return 19.5;
    if (remaining > 8) return 24.5;
    if (remaining > 2) return 29.5;
    if (remaining === 2) return 34.5;
    return 52;
  }

  private getTargetRingRadius(remaining: number): number {
    if (remaining > 120) return BASE_ARENA_RADIUS;
    if (remaining > 40) return 214;
    if (remaining > 16) return 198;
    if (remaining > 4) return 182;
    return 166;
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
    const count = isLateStage ? 26 : 12;
    const palette = [...flag.colors, '#F8FAFC', '#F59E0B'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (isLateStage ? 110 : 75) + Math.random() * (isLateStage ? 210 : 140);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: isLateStage ? 3.5 + Math.random() * 4 : 2.2 + Math.random() * 2.8,
        color: palette[i % palette.length],
        alpha: 1,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        shape: isLateStage && i % 2 === 0 ? 'confetti' : 'circle',
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 12,
      });
    }
    this.triggerShockwave(x, y, isLateStage ? 64 : 36, flag.colors[0] ?? '#EF4444', isLateStage ? 3 : 2);
    this.floatingTags.push({
      x,
      y,
      vy: -38,
      text: `${flag.code} OUT`,
      color: isLateStage ? '#FBBF24' : '#FCA5A5',
      alpha: 1,
    });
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

    // Always animate celebration fireworks & flying knockouts smoothly
    if (this.championCelebrationMode && this.championEntity) {
      this.updateVisualEffects(dtClamped);
      this.fireworkTimer += dtClamped;
      if (this.fireworkTimer >= 0.55) {
        this.fireworkTimer = 0;
        this.spawnChampionFirework(this.championEntity.flag);
      }
      // Glide champion smoothly toward arena center
      this.championEntity.x += (ARENA_CX - this.championEntity.x) * Math.min(1, dtClamped * 5);
      this.championEntity.y += (ARENA_CY - this.championEntity.y) * Math.min(1, dtClamped * 5);
      this.championEntity.radius += (54 - this.championEntity.radius) * Math.min(1, dtClamped * 5);
      this.championEntity.rotation *= 0.92;
      this.ringAngle += dtClamped * 0.65;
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

    // Smoothly scale ring & flag radii
    this.targetRingRadius = this.isIdlePreview
      ? BASE_ARENA_RADIUS
      : this.getTargetRingRadius(remaining);
    this.ringRadius += (this.targetRingRadius - this.ringRadius) * Math.min(1, dt * 2.2);

    const targetFlagR = this.isIdlePreview ? 10.2 : this.getTargetFlagRadius(remaining);

    // Tight, suspenseful breach width scaled gently as flags grow larger
    const baseBreach =
      remaining > 150
        ? 0.13
        : remaining > 60
          ? 0.145
          : remaining > 16
            ? 0.17
            : remaining > 4
              ? 0.205
              : 0.235;
    // Gentle anti-stall widening only after prolonged drought so gap stays visibly small
    const stallBoost = this.isIdlePreview
      ? 0
      : Math.min(0.14, Math.max(0, (this.timeSinceLastElim - 4.5) * 0.025));
    this.breachHalfAngle = baseBreach + stallBoost;

    const ringSpinSpeed = remaining <= 16 ? 1.55 : 1.15;
    this.ringAngle = normalizeAngle(this.ringAngle + ringSpinSpeed * dt);

    // Periodic radial pulse wave to keep gameplay kinetic & exciting
    this.pulseTimer += dt;
    const pulseInterval = remaining <= 16 ? 2.2 : 3.2;
    let triggerPulse = false;
    if (this.pulseTimer >= pulseInterval) {
      this.pulseTimer = 0;
      triggerPulse = true;
      if (!this.isIdlePreview) {
        this.triggerShockwave(ARENA_CX, ARENA_CY, this.ringRadius, 'rgba(56, 189, 248, 0.38)', 2);
      }
    }

    // Update each active flag entity
    const gravity = remaining <= 4 ? 105 : 138;
    const minSpeed = remaining <= 16 ? 155 : 115;
    const maxSpeed = remaining <= 16 ? 375 : 320;

    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      e.radius += (targetFlagR - e.radius) * Math.min(1, dt * 3.5);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      // Gravity + subtle swirling angular impulse
      e.vy += gravity * dt;

      if (triggerPulse) {
        const dx = e.x - ARENA_CX;
        const dy = e.y - ARENA_CY;
        const dist = Math.hypot(dx, dy) || 1;
        const kick = 65 + Math.random() * 55;
        // Mix radial & tangential kick
        e.vx += (dx / dist) * kick * 0.65 - (dy / dist) * kick * 0.55;
        e.vy += (dy / dist) * kick * 0.65 + (dx / dist) * kick * 0.55;
      }

      // Final 2 gentle duel engagement so they actively clash
      if (!this.isIdlePreview && remaining === 2) {
        const other = this.entities[i === 0 ? 1 : 0];
        const dx = other.x - e.x;
        const dy = other.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.vx += (dx / d) * 38 * dt;
        e.vy += (dy / d) * 38 * dt;
      }

      // Enforce vibrant kinetic energy bounds
      const spd = Math.hypot(e.vx, e.vy);
      if (spd < minSpeed && spd > 0.01) {
        const scale = minSpeed / spd;
        e.vx *= scale;
        e.vy *= scale;
      } else if (spd > maxSpeed) {
        const scale = maxSpeed / spd;
        e.vx *= scale;
        e.vy *= scale;
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.rotation += e.vr * dt;

      // Record motion trail for final 24 flags
      if (remaining <= 24) {
        e.trail.push({ x: e.x, y: e.y });
        if (e.trail.length > 7) e.trail.shift();
      } else if (e.trail.length > 0) {
        e.trail.length = 0;
      }
    }

    // Spatial hash grid for ultra-fast O(N) circle-circle collisions
    const cellSize = Math.max(24, targetFlagR * 2.4);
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
                const restitution = remaining <= 16 ? 1.03 : 0.99;
                const impulse = (-(1 + restitution) * velAlongNormal) * 0.5;
                a.vx -= impulse * nx;
                a.vy -= impulse * ny;
                b.vx += impulse * nx;
                b.vy += impulse * ny;

                a.vr = Math.max(-5, Math.min(5, a.vr + (Math.random() - 0.5) * 1.4));
                b.vr = Math.max(-5, Math.min(5, b.vr + (Math.random() - 0.5) * 1.4));

                const impactMag = Math.abs(velAlongNormal);
                if (!this.isIdlePreview && impactMag > 160) {
                  a.hitFlash = 0.6;
                  b.hitFlash = 0.6;
                  this.spawnClashSparks(
                    (a.x + b.x) * 0.5,
                    (a.y + b.y) * 0.5,
                    a.flag.colors[0] ?? '#FFFFFF',
                    b.flag.colors[0] ?? '#F59E0B'
                  );
                  if (remaining <= 20) {
                    soundFX.playClash(Math.min(1, impactMag / 340));
                  }
                }
              }
            }
          }
        }
      }
    }

    // Ring wall bounce & breach elimination check
    const survivors: ActiveFlagEntity[] = [];
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      const dx = e.x - ARENA_CX;
      const dy = e.y - ARENA_CY;
      const dist = Math.hypot(dx, dy);

      if (dist + e.radius >= this.ringRadius) {
        const angle = Math.atan2(dy, dx);
        const diff = Math.abs(angleDiff(angle, this.ringAngle));
        const inBreach = !this.isIdlePreview && diff < this.breachHalfAngle;

        if (inBreach) {
          // Only eliminate once center nears/crosses the ring boundary
          if (dist > this.ringRadius - e.radius * 0.25 && this.entities.length > 1) {
            e.eliminated = true;
            // Propel dramatically outward!
            const nx = dx / (dist || 1);
            const ny = dy / (dist || 1);
            e.vx = nx * 270 + e.vx * 0.35;
            e.vy = ny * 270 + e.vy * 0.35;
            e.vr = (Math.random() > 0.5 ? 1 : -1) * 9;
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
          // Elastic bounce off solid ring wall
          const nx = dx / (dist || 1);
          const ny = dy / (dist || 1);
          e.x = ARENA_CX + nx * (this.ringRadius - e.radius);
          e.y = ARENA_CY + ny * (this.ringRadius - e.radius);

          const dot = e.vx * nx + e.vy * ny;
          if (dot > 0) {
            const wallBounce = 1.02;
            e.vx -= (1 + wallBounce) * dot * nx;
            e.vy -= (1 + wallBounce) * dot * ny;
            // Subtle tangential spin transfer from the rotating ring
            e.vx += -ny * 18;
            e.vy += nx * 18;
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
        this.triggerShockwave(ARENA_CX, ARENA_CY, this.ringRadius * 1.2, '#38BDF8', 3);
      } else if (rem <= 16 && rem > 4 && !this.reachedMilestones.has(16)) {
        this.reachedMilestones.add(16);
        this.stageBanner = 'Final 16';
        this.stageBannerTimer = 2.4;
        soundFX.playStageAlert(false);
        this.triggerShockwave(ARENA_CX, ARENA_CY, this.ringRadius * 1.25, '#F59E0B', 4);
      } else if (rem <= 4 && rem > 2 && !this.reachedMilestones.has(4)) {
        this.reachedMilestones.add(4);
        this.stageBanner = 'Final 4';
        this.stageBannerTimer = 2.4;
        soundFX.playStageAlert(false);
        this.triggerShockwave(ARENA_CX, ARENA_CY, this.ringRadius * 1.3, '#F59E0B', 4.5);
      } else if (rem === 2 && !this.reachedMilestones.has(2)) {
        this.reachedMilestones.add(2);
        this.stageBanner = 'Championship Duel';
        this.stageBannerTimer = 3.0;
        soundFX.playStageAlert(true);
        this.triggerShockwave(ARENA_CX, ARENA_CY, this.ringRadius * 1.35, '#FBBF24', 5);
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
    // Eliminated flying flags
    for (let i = this.eliminatedFlying.length - 1; i >= 0; i--) {
      const f = this.eliminatedFlying[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 260 * dt;
      f.rotation += f.vr * dt;
      f.fadeAlpha -= dt * 1.6;
      if (f.fadeAlpha <= 0) {
        this.eliminatedFlying.splice(i, 1);
      }
    }

    // Particles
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

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 6.5) + 40 * dt;
      sw.alpha -= dt * 1.75;
      if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    // Floating KO tags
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

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // 1. Deep Arena Studio Backdrop (9:16)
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

    // Subtle geometric stadium crosshair lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ARENA_CX, ARENA_CY, BASE_ARENA_RADIUS + 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ARENA_CX, ARENA_CY, this.ringRadius * 0.55, 0, Math.PI * 2);
    ctx.stroke();

    // Inner arena floor disc glow
    const remaining = this.entities.length;
    const isFinalShowdown = !this.isIdlePreview && remaining <= 16;
    const isFinalTwo = !this.isIdlePreview && remaining <= 2;

    const floorGrad = ctx.createRadialGradient(
      ARENA_CX,
      ARENA_CY,
      10,
      ARENA_CX,
      ARENA_CY,
      this.ringRadius
    );
    if (this.championCelebrationMode) {
      floorGrad.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
      floorGrad.addColorStop(1, 'rgba(15, 23, 42, 0.55)');
    } else if (isFinalTwo) {
      floorGrad.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
      floorGrad.addColorStop(1, 'rgba(15, 23, 42, 0.65)');
    } else {
      floorGrad.addColorStop(0, 'rgba(30, 41, 59, 0.45)');
      floorGrad.addColorStop(1, 'rgba(10, 15, 28, 0.75)');
    }
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.arc(ARENA_CX, ARENA_CY, this.ringRadius, 0, Math.PI * 2);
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

    // 3. Rotating Elimination Ring (arc excluding the breach opening)
    const startArc = this.ringAngle + this.breachHalfAngle;
    const endArc = this.ringAngle + Math.PI * 2 - this.breachHalfAngle;

    // Subtle dashed breach danger zone arc
    if (!this.isIdlePreview && !this.championCelebrationMode) {
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(
        ARENA_CX,
        ARENA_CY,
        this.ringRadius,
        this.ringAngle - this.breachHalfAngle,
        this.ringAngle + this.breachHalfAngle
      );
      ctx.stroke();
      ctx.restore();
    }

    // Outer metallic halo of ring
    ctx.save();
    ctx.strokeStyle = this.championCelebrationMode
      ? '#F59E0B'
      : isFinalTwo
        ? '#FBBF24'
        : isFinalShowdown
          ? '#F59E0B'
          : '#38BDF8';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.shadowColor = isFinalShowdown || this.championCelebrationMode ? '#F59E0B' : '#0EA5E9';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    if (this.championCelebrationMode || this.isIdlePreview) {
      ctx.arc(ARENA_CX, ARENA_CY, this.ringRadius, 0, Math.PI * 2);
    } else {
      ctx.arc(ARENA_CX, ARENA_CY, this.ringRadius, startArc, endArc);
    }
    ctx.stroke();

    // Crisp bright inner core stroke on the ring
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (this.championCelebrationMode || this.isIdlePreview) {
      ctx.arc(ARENA_CX, ARENA_CY, this.ringRadius, 0, Math.PI * 2);
    } else {
      ctx.arc(ARENA_CX, ARENA_CY, this.ringRadius, startArc, endArc);
    }
    ctx.stroke();
    ctx.restore();

    // Glowing Gatepost nodes on either side of the breach
    if (!this.isIdlePreview && !this.championCelebrationMode) {
      const gateAngles = [startArc, endArc];
      for (const ga of gateAngles) {
        const gx = ARENA_CX + Math.cos(ga) * this.ringRadius;
        const gy = ARENA_CY + Math.sin(ga) * this.ringRadius;
        ctx.save();
        ctx.fillStyle = '#EF4444';
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(gx, gy, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 4. Flying eliminated flags (behind active ring)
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
      // Motion trail for final 24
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

      // Champion golden halo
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

      // Brief impact highlight flash
      if (e.hitFlash > 0) {
        ctx.globalAlpha = e.hitFlash * 0.55;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Readable country code / name tag when <= 16 remain
      if (showLabels) {
        ctx.save();
        ctx.font = remaining <= 4 ? '700 13px "Plus Jakarta Sans", sans-serif' : '600 11px "JetBrains Mono", monospace';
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

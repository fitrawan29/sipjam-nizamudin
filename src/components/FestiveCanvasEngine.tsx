'use client';

import { useEffect, useRef } from 'react';
import type { LoginSeasonalEffectId, LoginSeasonalTheme } from '@/lib/loginSeasonalTheme';

type FestivePreset =
  | 'fireworks'
  | 'snow_bokeh'
  | 'sky_lanterns'
  | 'meihua_fireworks'
  | 'merah_putih_confetti'
  | 'golden_stardust'
  | 'nyepi_constellation'
  | 'dawn_sparkles';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  rot: number;
  vRot: number;
  phase: number;
  depth: number;
  kind: 'flake' | 'bokeh' | 'lantern' | 'petal' | 'ribbon' | 'spark' | 'mote' | 'star';
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
}

function mapThemeToPreset(id: LoginSeasonalEffectId, isPeakDay: boolean): FestivePreset {
  switch (id) {
    case 'tahun_baru':
      return 'fireworks';
    case 'idul_fitri':
      return isPeakDay ? 'fireworks' : 'golden_stardust';
    case 'natal':
      return 'snow_bokeh';
    case 'waisak':
      return 'sky_lanterns';
    case 'imlek':
      return 'meihua_fireworks';
    case 'kemerdekaan':
      return 'merah_putih_confetti';
    case 'nyepi':
      return 'nyepi_constellation';
    case 'ramadan':
    case 'idul_adha':
    case 'tahun_baru_islam':
    case 'maulid_isra':
      return 'golden_stardust';
    case 'paskah':
    case 'pendidikan_nasional':
    case 'nasional_lainnya':
    default:
      return 'dawn_sparkles';
  }
}

function getFireworkPalette(id: LoginSeasonalEffectId): string[] {
  if (id === 'idul_fitri') return ['#FDE68A', '#F59E0B', '#34D399', '#10B981', '#FEF3C7'];
  if (id === 'imlek') return ['#EF4444', '#F59E0B', '#FDE68A', '#DC2626', '#FEF3C7'];
  if (id === 'kemerdekaan') return ['#EF4444', '#FFFFFF', '#FDE68A', '#F59E0B'];
  return ['#FDE68A', '#38BDF8', '#34D399', '#F59E0B', '#FEF3C7'];
}

/**
 * Pure Client-Side HTML5 Canvas 2D Festive Particle Engine
 * - 0 External Dependencies, 0 DB Queries, 0 Network Calls, 0 Supabase Egress/Logs
 * - Auto-throttles on mobile, pauses on hidden tab / student exam / reduced motion
 */
export default function FestiveCanvasEngine({
  theme,
  intensity = 'meriah',
}: {
  theme: LoginSeasonalTheme;
  intensity?: 'meriah' | 'halus';
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (intensity !== 'meriah') return;
    if (typeof window === 'undefined') return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const preset = mapThemeToPreset(theme.id, theme.isPeakDay);
    const fwPalette = getFireworkPalette(theme.id);
    const hasFireworks =
      preset === 'fireworks' ||
      (preset === 'meihua_fireworks' && theme.isPeakDay) ||
      (preset === 'merah_putih_confetti' && theme.isPeakDay);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let isMobile = width < 640;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      isMobile = width < 640;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles: Particle[] = [];
    const rockets: FireworkRocket[] = [];
    const shootingStars: ShootingStar[] = [];

    const baseCount = isMobile ? 24 : 46;
    const rand = (min: number, max: number) => min + Math.random() * (max - min);
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

    const spawnAmbientParticle = (randomY: boolean): Particle => {
      const depth = rand(0.45, 1.15);
      if (preset === 'snow_bokeh') {
        const isBokeh = Math.random() < 0.42;
        return {
          x: rand(0, width),
          y: randomY ? rand(0, height) : rand(-24, -6),
          vx: rand(-10, 14) * depth,
          vy: rand(22, 48) * depth,
          size: isBokeh ? rand(4.5, 9.5) * depth : rand(2.5, 5.5) * depth,
          alpha: isBokeh ? rand(0.18, 0.36) : rand(0.45, 0.85),
          life: 0,
          maxLife: 999,
          color: Math.random() < 0.25 ? '#BAE6FD' : '#FFFFFF',
          rot: rand(0, Math.PI * 2),
          vRot: rand(-0.8, 0.8),
          phase: rand(0, Math.PI * 2),
          depth,
          kind: isBokeh ? 'bokeh' : 'flake',
        };
      }
      if (preset === 'sky_lanterns') {
        return {
          x: rand(width * 0.04, width * 0.96),
          y: randomY ? rand(0, height) : height + rand(12, 45),
          vx: rand(-8, 8),
          vy: -rand(16, 34) * depth,
          size: rand(7, 13) * depth,
          alpha: rand(0.45, 0.82),
          life: 0,
          maxLife: 999,
          color: pick(['#F59E0B', '#FBBF24', '#FDE68A']),
          rot: rand(-0.08, 0.08),
          vRot: rand(-0.15, 0.15),
          phase: rand(0, Math.PI * 2),
          depth,
          kind: 'lantern',
        };
      }
      if (preset === 'meihua_fireworks') {
        return {
          x: rand(0, width),
          y: randomY ? rand(0, height) : rand(-20, -4),
          vx: rand(-14, 18) * depth,
          vy: rand(24, 52) * depth,
          size: rand(4.5, 8.5) * depth,
          alpha: rand(0.45, 0.85),
          life: 0,
          maxLife: 999,
          color: pick(['#FB7185', '#F43F5E', '#FDE68A', '#FCA5A5']),
          rot: rand(0, Math.PI * 2),
          vRot: rand(-2.2, 2.2),
          phase: rand(0, Math.PI * 2),
          depth,
          kind: 'petal',
        };
      }
      if (preset === 'merah_putih_confetti') {
        return {
          x: rand(0, width),
          y: randomY ? rand(0, height) : rand(-20, -4),
          vx: rand(-16, 16) * depth,
          vy: rand(32, 66) * depth,
          size: rand(5, 9) * depth,
          alpha: rand(0.55, 0.88),
          life: 0,
          maxLife: 999,
          color: pick(['#EF4444', '#DC2626', '#FFFFFF', '#FDE68A']),
          rot: rand(0, Math.PI * 2),
          vRot: rand(-3.4, 3.4),
          phase: rand(0, Math.PI * 2),
          depth,
          kind: 'ribbon',
        };
      }
      if (preset === 'nyepi_constellation') {
        return {
          x: rand(0, width),
          y: rand(0, height),
          vx: 0,
          vy: 0,
          size: rand(1.4, 3.4) * depth,
          alpha: rand(0.25, 0.85),
          life: 0,
          maxLife: 999,
          color: pick(['#FEF3C7', '#FDE68A', '#BAE6FD', '#FFFFFF']),
          rot: 0,
          vRot: 0,
          phase: rand(0, Math.PI * 2),
          depth,
          kind: 'star',
        };
      }
      if (preset === 'fireworks') {
        return {
          x: rand(0, width),
          y: randomY ? rand(0, height) : rand(-16, -4),
          vx: rand(-14, 14) * depth,
          vy: rand(26, 52) * depth,
          size: rand(4.5, 8) * depth,
          alpha: rand(0.45, 0.8),
          life: 0,
          maxLife: 999,
          color: pick(fwPalette),
          rot: rand(0, Math.PI * 2),
          vRot: rand(-3, 3),
          phase: rand(0, Math.PI * 2),
          depth,
          kind: 'ribbon',
        };
      }
      // golden_stardust & dawn_sparkles
      return {
        x: rand(0, width),
        y: randomY ? rand(0, height) : height + rand(6, 28),
        vx: rand(-9, 9) * depth,
        vy: -rand(14, 34) * depth,
        size: rand(2, 5.2) * depth,
        alpha: rand(0.32, 0.78),
        life: 0,
        maxLife: 999,
        color:
          preset === 'golden_stardust'
            ? pick(['#FDE68A', '#F59E0B', '#34D399', '#FEF3C7'])
            : pick(['#FDE68A', '#38BDF8', '#14B8A6', '#FEF3C7']),
        rot: 0,
        vRot: 0,
        phase: rand(0, Math.PI * 2),
        depth,
        kind: 'mote',
      };
    };

    const ambientTarget =
      preset === 'sky_lanterns'
        ? Math.round(baseCount * 0.45)
        : preset === 'fireworks'
        ? Math.round(baseCount * 0.42)
        : baseCount;

    for (let i = 0; i < ambientTarget; i++) {
      particles.push(spawnAmbientParticle(true));
    }

    const launchRocket = () => {
      if (rockets.length >= (isMobile ? 2 : 3)) return;
      rockets.push({
        x: rand(width * 0.12, width * 0.88),
        y: height + 10,
        vx: rand(-35, 35),
        vy: -rand(height * 0.62, height * 0.88),
        targetY: rand(height * 0.16, height * 0.42),
        color: pick(fwPalette),
        trail: [],
      });
    };

    const explodeRocket = (rx: number, ry: number, baseColor: string) => {
      const sparkCount = isMobile ? 24 : 38;
      for (let i = 0; i < sparkCount; i++) {
        const angle = (Math.PI * 2 * i) / sparkCount + rand(-0.12, 0.12);
        const speed = rand(55, isMobile ? 145 : 195);
        particles.push({
          x: rx,
          y: ry,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: rand(1.8, 3.6),
          alpha: 1,
          life: 0,
          maxLife: rand(0.85, 1.45),
          color: Math.random() < 0.72 ? baseColor : '#FFFFFF',
          rot: 0,
          vRot: 0,
          phase: rand(0, Math.PI * 2),
          depth: 1,
          kind: 'spark',
        });
      }
    };

    if (hasFireworks) {
      launchRocket();
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let nextRocketAt = rand(0.9, 1.8);
    let nextShootingAt = rand(2.2, 4.5);
    let pausedByVisibility = document.hidden;

    const handleVisibility = () => {
      pausedByVisibility = document.hidden;
      if (!pausedByVisibility) {
        lastTime = performance.now();
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);

      if (pausedByVisibility) return;
      // Pause & clear immediately if student exam is active or user paused motion
      if (
        document.getElementById('student-exam-container') ||
        document.documentElement.dataset.motionPaused === 'true'
      ) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      // Launch festive fireworks periodically
      if (hasFireworks && elapsed >= nextRocketAt) {
        launchRocket();
        nextRocketAt = elapsed + rand(theme.isPeakDay ? 1.6 : 2.8, theme.isPeakDay ? 3.0 : 4.6);
      }

      // Launch serene shooting stars on Nyepi
      if (preset === 'nyepi_constellation' && elapsed >= nextShootingAt) {
        shootingStars.push({
          x: rand(width * 0.15, width * 0.85),
          y: rand(height * 0.06, height * 0.35),
          vx: rand(220, 340),
          vy: rand(95, 160),
          life: 0,
          maxLife: rand(0.7, 1.15),
          length: rand(55, 95),
        });
        nextShootingAt = elapsed + rand(3.5, 7.0);
      }

      // Update & draw rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 7) r.trail.shift();

        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 240 * dt;

        if (r.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(r.trail[0].x, r.trail[0].y);
          for (let t = 1; t < r.trail.length; t++) {
            ctx.lineTo(r.trail[t].x, r.trail[t].y);
          }
          ctx.strokeStyle = r.color;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.9;
        ctx.fill();

        if (r.y <= r.targetY || r.vy >= -20) {
          explodeRocket(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      // Update & draw shooting stars
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const s = shootingStars[i];
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const progress = s.life / s.maxLife;
        if (progress >= 1) {
          shootingStars.splice(i, 1);
          continue;
        }
        const fade = Math.sin(progress * Math.PI);
        const norm = Math.hypot(s.vx, s.vy) || 1;
        const tailX = s.x - (s.vx / norm) * s.length;
        const tailY = s.y - (s.vy / norm) * s.length;
        const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
        grad.addColorStop(0, `rgba(254, 243, 199, ${0.85 * fade})`);
        grad.addColorStop(1, 'rgba(254, 243, 199, 0)');
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tailX, tailY);
        ctx.strokeStyle = grad;
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Update & draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;

        if (p.kind === 'spark') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.97;
          p.vy = p.vy * 0.97 + 135 * dt;
          const remaining = 1 - p.life / p.maxLife;
          if (remaining <= 0) {
            particles.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = Math.max(0, remaining * (0.75 + 0.25 * Math.sin(elapsed * 18 + p.phase)));
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * remaining), 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        // Ambient movement
        const sway = Math.sin(elapsed * 1.4 + p.phase) * 16 * p.depth;
        p.x += (p.vx + sway * 0.45) * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;

        // Wrap around viewport
        if (p.vy > 0 && p.y > height + 24) {
          p.y = -18;
          p.x = rand(0, width);
        } else if (p.vy < 0 && p.y < -36) {
          p.y = height + 24;
          p.x = rand(0, width);
        }
        if (p.x < -30) p.x = width + 20;
        if (p.x > width + 30) p.x = -20;

        if (p.kind === 'bokeh') {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'flake') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.alpha;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.1;
          for (let arm = 0; arm < 3; arm++) {
            const a = (arm * Math.PI) / 3;
            const dx = Math.cos(a) * p.size;
            const dy = Math.sin(a) * p.size;
            ctx.beginPath();
            ctx.moveTo(-dx, -dy);
            ctx.lineTo(dx, dy);
            ctx.stroke();
          }
          ctx.restore();
        } else if (p.kind === 'lantern') {
          const flicker = 0.82 + 0.18 * Math.sin(elapsed * 6.5 + p.phase);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(elapsed * 1.1 + p.phase) * 0.08);
          // Warm outer halo
          const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, p.size * 2.1);
          halo.addColorStop(0, `rgba(253, 230, 138, ${0.38 * flicker})`);
          halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 2.1, 0, Math.PI * 2);
          ctx.fill();
          // Lantern body
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.roundRect(-p.size * 0.55, -p.size * 0.72, p.size * 1.1, p.size * 1.44, p.size * 0.35);
          ctx.fill();
          // Flame core
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(0, p.size * 0.3, p.size * 0.24 * flicker, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === 'petal') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(elapsed * 2.2 + p.phase)));
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === 'ribbon') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          const tilt = Math.cos(elapsed * 4.2 + p.phase);
          ctx.scale(1, Math.max(0.25, Math.abs(tilt)));
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.6, -p.size * 0.32, p.size * 1.2, p.size * 0.64);
          ctx.restore();
        } else if (p.kind === 'star') {
          const twinkle = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + p.phase));
          ctx.globalAlpha = p.alpha * twinkle;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // glowing mote / firefly
          const pulse = 0.55 + 0.45 * Math.sin(elapsed * 3.1 + p.phase);
          const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.2);
          halo.addColorStop(0, p.color);
          halo.addColorStop(1, 'rgba(253, 230, 138, 0)');
          ctx.globalAlpha = p.alpha * pulse;
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [theme.id, theme.isPeakDay, intensity]);

  if (intensity !== 'meriah') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-festive-canvas={theme.id}
      className="pointer-events-none select-none fixed inset-0 z-[26] w-full h-full print:hidden no-print"
    />
  );
}

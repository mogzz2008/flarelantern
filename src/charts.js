/**
 * 60fps canvas visualizations: the lantern, flare-trigger timeline, and nutrient radar.
 * Animations pause when the document is hidden or reduced-motion is requested.
 */

import { clamp } from './util.js';

const running = new Set();
let ticking = false;
let last = 0;

function loop(ts) {
  ticking = true;
  const dt = Math.min(32, ts - last || 16);
  last = ts;
  for (const job of [...running]) {
    if (job.dead || !job.canvas.isConnected) {
      running.delete(job);
      continue;
    }
    job.draw(ts, dt);
  }
  if (running.size) requestAnimationFrame(loop);
  else ticking = false;
}

function start(job) {
  running.add(job);
  if (!ticking) requestAnimationFrame(loop);
  return () => { job.dead = true; running.delete(job); };
}

function sizeCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { w, h, dpr, cssW: rect.width, cssH: rect.height };
}

function prefersReduced(state) {
  return Boolean(state?.reducedMotion) || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/** Lantern glow. intensity 0–1 from recent symptom burden; flare pulses warmer. */
export function mountLantern(canvas, { intensity = 0.4, flare = false, reduced = false } = {}) {
  const particles = Array.from({ length: 36 }, (_, i) => ({
    a: Math.random() * Math.PI * 2,
    r: 0.15 + Math.random() * 0.35,
    s: 0.0004 + Math.random() * 0.0008,
    size: 0.8 + Math.random() * 1.8,
    phase: Math.random() * Math.PI * 2,
    i,
  }));
  const job = {
    canvas,
    dead: false,
    draw(ts) {
      const { w, h } = sizeCanvas(canvas);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.58;
      const scale = Math.min(w, h);
      const t = reduced ? 0 : ts / 1000;
      const flicker = reduced ? 0 : Math.sin(t * 3.1) * 0.04 + Math.sin(t * 7.7) * 0.02;
      const glow = clamp(0.45 + intensity * 0.4 + flicker, 0.3, 1);
      const warm = flare ? 1 : intensity;

      // ambient night
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, scale * 0.7);
      bg.addColorStop(0, `rgba(${flare ? 90 : 40}, ${22 + (1 - warm) * 30}, 16, 0.15)`);
      bg.addColorStop(1, 'rgba(20, 12, 8, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // halo
      const halo = ctx.createRadialGradient(cx, cy - scale * 0.02, scale * 0.02, cx, cy, scale * 0.38);
      const r = Math.round(230 - warm * 20);
      const g = Math.round(150 - warm * 70);
      const b = Math.round(60 - warm * 20);
      halo.addColorStop(0, `rgba(255, 220, 140, ${0.55 * glow})`);
      halo.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${0.28 * glow})`);
      halo.addColorStop(1, 'rgba(180, 60, 20, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 0.38, 0, Math.PI * 2);
      ctx.fill();

      // glass body
      ctx.save();
      ctx.translate(cx, cy);
      const bodyW = scale * 0.16;
      const bodyH = scale * 0.28;
      roundPane(ctx, -bodyW / 2, -bodyH / 2, bodyW, bodyH, scale * 0.04);
      const glass = ctx.createLinearGradient(0, -bodyH / 2, 0, bodyH / 2);
      glass.addColorStop(0, 'rgba(255, 236, 190, 0.28)');
      glass.addColorStop(0.5, `rgba(255, ${180 - warm * 40}, 90, 0.18)`);
      glass.addColorStop(1, 'rgba(80, 30, 16, 0.35)');
      ctx.fillStyle = glass;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 210, 130, 0.55)';
      ctx.lineWidth = Math.max(1, scale * 0.006);
      ctx.stroke();
      // highlight
      ctx.beginPath();
      ctx.ellipse(-bodyW * 0.22, -bodyH * 0.15, bodyW * 0.12, bodyH * 0.28, -0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.restore();

      // flame
      const flameH = scale * 0.11 * (0.9 + flicker * 2);
      ctx.save();
      ctx.translate(cx, cy + scale * 0.02);
      const flame = ctx.createRadialGradient(0, -flameH * 0.2, 0, 0, 0, flameH);
      flame.addColorStop(0, 'rgba(255, 250, 220, 0.95)');
      flame.addColorStop(0.35, `rgba(255, ${200 - warm * 40}, 80, 0.8)`);
      flame.addColorStop(1, 'rgba(200, 40, 10, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(0, -flameH);
      ctx.bezierCurveTo(scale * 0.04, -flameH * 0.4, scale * 0.04, 0, 0, scale * 0.03);
      ctx.bezierCurveTo(-scale * 0.04, 0, -scale * 0.04, -flameH * 0.4, 0, -flameH);
      ctx.fill();
      ctx.restore();

      // brass cap + base
      ctx.fillStyle = '#c9a056';
      ctx.beginPath();
      ctx.roundRect(cx - scale * 0.07, cy - scale * 0.16, scale * 0.14, scale * 0.035, scale * 0.01);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(cx - scale * 0.09, cy + scale * 0.125, scale * 0.18, scale * 0.04, scale * 0.01);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 220, 150, 0.7)';
      ctx.lineWidth = Math.max(1.5, scale * 0.008);
      ctx.beginPath();
      ctx.arc(cx, cy - scale * 0.17, scale * 0.055, Math.PI, 0);
      ctx.stroke();

      // embers
      if (!reduced) {
        particles.forEach((p) => {
          const rise = ((t * p.s * 60 + p.phase) % 1);
          const x = cx + Math.cos(p.a + t * 0.3) * p.r * scale * 0.22;
          const y = cy + scale * 0.08 - rise * scale * 0.45;
          const alpha = (1 - rise) * 0.45 * glow;
          ctx.beginPath();
          ctx.fillStyle = `rgba(255, ${180 + p.i}, 80, ${alpha})`;
          ctx.arc(x, y, p.size * (scale / 180), 0, Math.PI * 2);
          ctx.fill();
        });
      }
    },
  };
  job.draw(0);
  return start(job);
}

function roundPane(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/** Flare-trigger timeline with hover scrub. rows from dayRollup(). */
export function mountTimeline(canvas, { rows = [], reduced = false, onHover = null } = {}) {
  let hover = -1;
  const job = {
    canvas,
    dead: false,
    draw() {
      const { w, h, dpr } = sizeCanvas(canvas);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      const padL = 44 * dpr;
      const padR = 16 * dpr;
      const padT = 18 * dpr;
      const padB = 28 * dpr;
      const iw = w - padL - padR;
      const ih = h - padT - padB;
      const n = rows.length;
      if (!n) {
        ctx.fillStyle = 'rgba(255,236,210,0.6)';
        ctx.font = `${13 * dpr}px "Source Sans 3", sans-serif`;
        ctx.fillText('Log a couple of weeks to see the lantern’s timeline.', padL, h / 2);
        return;
      }
      const xAt = (i) => padL + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
      const composites = rows.map((r) => (Number.isFinite(r.composite) ? r.composite : null));
      const maxY = 10;

      // grid
      ctx.strokeStyle = 'rgba(255, 220, 170, 0.08)';
      ctx.lineWidth = 1 * dpr;
      for (let y = 0; y <= 10; y += 2) {
        const yy = padT + ih - (y / maxY) * ih;
        ctx.beginPath();
        ctx.moveTo(padL, yy);
        ctx.lineTo(padL + iw, yy);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 226, 190, 0.45)';
        ctx.font = `${10 * dpr}px "IBM Plex Mono", monospace`;
        ctx.fillText(String(y), 8 * dpr, yy + 3 * dpr);
      }

      // area — symptom composite
      ctx.beginPath();
      let started = false;
      composites.forEach((v, i) => {
        if (v === null) return;
        const x = xAt(i);
        const y = padT + ih - (v / maxY) * ih;
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = 'rgba(255, 176, 90, 0.95)';
      ctx.lineWidth = 2.2 * dpr;
      ctx.stroke();
      // fill under last path: rebuild
      ctx.beginPath();
      started = false;
      let lastX = padL;
      composites.forEach((v, i) => {
        if (v === null) return;
        const x = xAt(i);
        const y = padT + ih - (v / maxY) * ih;
        if (!started) { ctx.moveTo(x, padT + ih); ctx.lineTo(x, y); started = true; }
        else ctx.lineTo(x, y);
        lastX = x;
      });
      if (started) {
        ctx.lineTo(lastX, padT + ih);
        ctx.closePath();
        const fill = ctx.createLinearGradient(0, padT, 0, padT + ih);
        fill.addColorStop(0, 'rgba(232, 90, 50, 0.28)');
        fill.addColorStop(1, 'rgba(232, 90, 50, 0.02)');
        ctx.fillStyle = fill;
        ctx.fill();
      }

      // Mediterranean pattern as gold stems
      rows.forEach((r, i) => {
        const x = xAt(i);
        const med = r.med?.score ?? 0;
        const y = padT + ih - (med / 10) * ih * 0.95;
        ctx.fillStyle = 'rgba(240, 196, 90, 0.85)';
        ctx.beginPath();
        ctx.arc(x, y, 2.4 * dpr, 0, Math.PI * 2);
        ctx.fill();
      });

      // flare marks
      rows.forEach((r, i) => {
        if (!r.flare) return;
        const x = xAt(i);
        ctx.strokeStyle = 'rgba(220, 50, 40, 0.9)';
        ctx.lineWidth = 1.6 * dpr;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + ih);
        ctx.stroke();
        ctx.fillStyle = '#e05a3a';
        ctx.beginPath();
        ctx.arc(x, padT + 6 * dpr, 4 * dpr, 0, Math.PI * 2);
        ctx.fill();
      });

      // processed-food ticks along baseline
      rows.forEach((r, i) => {
        if (r.med?.flags?.lowProcessed !== false) return;
        const x = xAt(i);
        ctx.fillStyle = 'rgba(160, 80, 40, 0.9)';
        ctx.fillRect(x - 2 * dpr, padT + ih - 6 * dpr, 4 * dpr, 6 * dpr);
      });

      // hover
      if (hover >= 0 && hover < n) {
        const x = xAt(hover);
        ctx.strokeStyle = 'rgba(255, 240, 200, 0.8)';
        ctx.setLineDash([4 * dpr, 4 * dpr]);
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + ih);
        ctx.stroke();
        ctx.setLineDash([]);
        const r = rows[hover];
        const label = `${r.date}  ·  composite ${r.composite ?? '—'}  ·  med ${r.med?.score ?? '—'}/10${r.flare ? '  ·  flare' : ''}`;
        ctx.font = `${11 * dpr}px "Source Sans 3", sans-serif`;
        const tw = ctx.measureText(label).width;
        const tx = clamp(x - tw / 2, padL, padL + iw - tw);
        ctx.fillStyle = 'rgba(28, 16, 10, 0.82)';
        ctx.fillRect(tx - 6 * dpr, 2 * dpr, tw + 12 * dpr, 18 * dpr);
        ctx.fillStyle = '#ffe9c4';
        ctx.fillText(label, tx, 15 * dpr);
      }

      // x labels
      ctx.fillStyle = 'rgba(255, 226, 190, 0.5)';
      ctx.font = `${10 * dpr}px "Source Sans 3", sans-serif`;
      [0, Math.floor((n - 1) / 2), n - 1].forEach((i) => {
        const label = rows[i]?.date?.slice(5) || '';
        ctx.fillText(label, xAt(i) - 16 * dpr, h - 8 * dpr);
      });
    },
  };

  const move = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const padL = 44;
    const padR = 16;
    const iw = rect.width - padL - padR;
    const n = rows.length;
    if (!n || iw <= 0) return;
    const t = clamp((x - padL) / iw, 0, 1);
    hover = Math.round(t * (n - 1));
    if (onHover) onHover(rows[hover], hover);
    if (reduced) job.draw(0);
  };
  const leave = () => { hover = -1; if (onHover) onHover(null, -1); if (reduced) job.draw(0); };
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mouseleave', leave);
  job.draw(0);
  const stop = start(job);
  return () => {
    canvas.removeEventListener('mousemove', move);
    canvas.removeEventListener('mouseleave', leave);
    stop();
  };
}

export function mountRadar(canvas, { axes = [], reduced = false } = {}) {
  let progress = reduced ? 1 : 0;
  const job = {
    canvas,
    dead: false,
    draw(_ts, dt = 16) {
      if (!reduced) progress = Math.min(1, progress + dt / 700);
      const { w, h, dpr } = sizeCanvas(canvas);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2 + 6 * dpr;
      const radius = Math.min(w, h) * 0.36;
      const n = axes.length;
      if (!n) return;

      const pt = (i, pct) => {
        const ang = -Math.PI / 2 + (i / n) * Math.PI * 2;
        const r = radius * (pct / 150);
        return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
      };

      [50, 100, 150].forEach((ring) => {
        ctx.beginPath();
        for (let i = 0; i < n; i += 1) {
          const [x, y] = pt(i, ring);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = ring === 100 ? 'rgba(255, 210, 120, 0.45)' : 'rgba(255, 220, 170, 0.12)';
        ctx.lineWidth = ring === 100 ? 1.4 * dpr : 1 * dpr;
        ctx.stroke();
      });

      ctx.strokeStyle = 'rgba(255, 220, 170, 0.16)';
      for (let i = 0; i < n; i += 1) {
        const [x, y] = pt(i, 150);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x, y);
        ctx.stroke();
      }

      ctx.beginPath();
      axes.forEach((ax, i) => {
        const [x, y] = pt(i, (ax.capped || 0) * progress);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(46, 140, 110, 0.32)';
      ctx.strokeStyle = 'rgba(140, 230, 190, 0.9)';
      ctx.lineWidth = 2 * dpr;
      ctx.fill();
      ctx.stroke();

      axes.forEach((ax, i) => {
        const [x, y] = pt(i, (ax.capped || 0) * progress);
        ctx.beginPath();
        ctx.fillStyle = ax.percent >= 80 ? '#b8f0d0' : '#ffcf7a';
        ctx.arc(x, y, 3.2 * dpr, 0, Math.PI * 2);
        ctx.fill();
        const ang = -Math.PI / 2 + (i / n) * Math.PI * 2;
        const lx = cx + Math.cos(ang) * (radius + 18 * dpr);
        const ly = cy + Math.sin(ang) * (radius + 18 * dpr);
        ctx.fillStyle = 'rgba(255, 230, 200, 0.85)';
        ctx.font = `${10 * dpr}px "Source Sans 3", sans-serif`;
        ctx.textAlign = Math.cos(ang) > 0.2 ? 'left' : Math.cos(ang) < -0.2 ? 'right' : 'center';
        ctx.textBaseline = Math.sin(ang) > 0.4 ? 'top' : Math.sin(ang) < -0.4 ? 'bottom' : 'middle';
        ctx.fillText(ax.label, lx, ly);
      });
    },
  };
  job.draw(0);
  return start(job);
}

export { prefersReduced };

/** Sparkle bursts and confetti. */
import { starSvg } from '../art/extras';
import { P } from '../art/tiles';

const BURST_COLORS = [P.yellow, P.orange, P.red, P.green, P.blue, P.purple, '#ffffff'];

/** A radial burst of stars and dots at (x, y) in `layer`'s coordinate space (fixed layer). */
export function burst(layer: HTMLElement, x: number, y: number, count = 14, spread = 1): void {
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'spark';
    const color = BURST_COLORS[i % BURST_COLORS.length] as string;
    const size = 18 + Math.random() * 26;
    if (i % 2 === 0) el.innerHTML = starSvg(color);
    else el.style.background = color;
    el.style.width = el.style.height = `${size}px`;
    el.style.left = `${x - size / 2}px`;
    el.style.top = `${y - size / 2}px`;
    layer.appendChild(el);
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const dist = (90 + Math.random() * 150) * spread;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const anim = el.animate?.(
      [
        { transform: 'translate(0,0) scale(.2) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx * 0.7}px,${dy * 0.7}px) scale(1.1) rotate(120deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px,${dy + 40}px) scale(.2) rotate(240deg)`, opacity: 0 },
      ],
      { duration: 800 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.3,1)' },
    );
    if (anim) anim.onfinish = () => el.remove();
    else el.remove();
  }
}

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vr: number;
  color: string;
  round: boolean;
}

/** Advance one confetti piece by dt seconds (pure, exported for tests). */
export function stepPiece(p: Piece, dt: number, height: number): Piece {
  const vy = Math.min(p.vy + 520 * dt, 360);
  const y = p.y + vy * dt;
  return {
    ...p,
    vy,
    x: p.x + p.vx * dt,
    y: y > height + 30 ? -30 : y,
    rot: p.rot + p.vr * dt,
  };
}

/** Canvas confetti that keeps falling until stopped. */
export class Confetti {
  private pieces: Piece[] = [];
  private raf = 0;
  private last = 0;
  private readonly ctx: CanvasRenderingContext2D | null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
  }

  start(count = 160): void {
    this.resize();
    const w = this.canvas.width;
    for (let i = 0; i < count; i++) {
      this.pieces.push({
        x: Math.random() * w,
        y: -Math.random() * this.canvas.height,
        vx: (Math.random() - 0.5) * 120,
        vy: 60 + Math.random() * 200,
        w: 10 + Math.random() * 14,
        h: 6 + Math.random() * 10,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 9,
        color: BURST_COLORS[i % BURST_COLORS.length] as string,
        round: i % 4 === 0,
      });
    }
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.draw(dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  private resize(): void {
    this.canvas.width = this.canvas.clientWidth || window.innerWidth;
    this.canvas.height = this.canvas.clientHeight || window.innerHeight;
  }

  private draw(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.pieces = this.pieces.map((p) => stepPiece(p, dt, this.canvas.height));
    for (const p of this.pieces) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.h * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }
  }
}

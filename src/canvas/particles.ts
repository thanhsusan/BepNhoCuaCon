export type ParticleKind =
  | 'steam'
  | 'oil'
  | 'bubble'
  | 'water'
  | 'smoke'
  | 'sparkle'
  | 'crumb'
  | 'herb';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
  kind: ParticleKind;
}

export class ParticleSystem {
  public items: Particle[] = [];

  public clear(): void {
    this.items = [];
  }

  public spawn(p: Omit<Particle, 'life'>): void {
    if (this.items.length > 260) {
      this.items.shift();
    }
    this.items.push({ ...p, life: 0 });
  }

  public burstSparkles(x: number, y: number, count = 10, color = '#FFD95A'): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 35 + Math.random() * 90;
      this.spawn({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        maxLife: 0.55 + Math.random() * 0.35,
        size: 5 + Math.random() * 6,
        color,
        alpha: 1,
        kind: 'sparkle',
      });
    }
  }

  public burstWater(x: number, y: number, count = 5): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 75,
        vy: -30 - Math.random() * 65,
        maxLife: 0.35 + Math.random() * 0.25,
        size: 3 + Math.random() * 3.5,
        color: '#9BE0FF',
        alpha: 0.85,
        kind: 'water',
      });
    }
  }

  public burstChopCrumbs(x: number, y: number, color: string, count = 7): void {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 110,
        vy: -45 - Math.random() * 65,
        maxLife: 0.42 + Math.random() * 0.22,
        size: 3.5 + Math.random() * 4,
        color,
        alpha: 0.95,
        kind: 'crumb',
      });
    }
  }

  public emitSteam(x: number, y: number, radius = 90): void {
    this.spawn({
      x: x + (Math.random() - 0.5) * radius,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 16,
      vy: -32 - Math.random() * 28,
      maxLife: 1.4 + Math.random() * 0.9,
      size: 14 + Math.random() * 14,
      color: '#FFFFFF',
      alpha: 0.34,
      kind: 'steam',
    });
  }

  public emitSmoke(x: number, y: number, radius = 95): void {
    this.spawn({
      x: x + (Math.random() - 0.5) * radius,
      y: y + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 26,
      vy: -48 - Math.random() * 35,
      maxLife: 1.2 + Math.random() * 0.8,
      size: 18 + Math.random() * 18,
      color: '#463F3B',
      alpha: 0.48,
      kind: 'smoke',
    });
  }

  public emitOilPop(x: number, y: number, radius = 95): void {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * radius * 0.7;
    this.spawn({
      x: x + Math.cos(a) * r,
      y: y + Math.sin(a) * r * 0.65,
      vx: (Math.random() - 0.5) * 60,
      vy: -55 - Math.random() * 55,
      maxLife: 0.32 + Math.random() * 0.2,
      size: 2.8 + Math.random() * 2.5,
      color: '#FFE08A',
      alpha: 0.95,
      kind: 'oil',
    });
  }

  public emitBubble(x: number, y: number, radius = 95): void {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * radius * 0.72;
    this.spawn({
      x: x + Math.cos(a) * r,
      y: y + Math.sin(a) * r * 0.68,
      vx: (Math.random() - 0.5) * 8,
      vy: -12 - Math.random() * 12,
      maxLife: 0.55 + Math.random() * 0.35,
      size: 4 + Math.random() * 6,
      color: '#FFFDF5',
      alpha: 0.78,
      kind: 'bubble',
    });
  }

  public update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.items.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'water' || p.kind === 'oil' || p.kind === 'crumb') {
        p.vy += 260 * dt;
      } else if (p.kind === 'steam' || p.kind === 'smoke') {
        p.size += 14 * dt;
        p.vx += Math.sin(p.life * 4 + i) * 8 * dt;
      }
    }
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const p of this.items) {
      const t = p.life / p.maxLife;
      const fade = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
      ctx.globalAlpha = Math.max(0, p.alpha * fade);

      if (p.kind === 'sparkle') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(t * 2.2);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const ang = (i * Math.PI) / 2;
          ctx.lineTo(Math.cos(ang) * p.size, Math.sin(ang) * p.size);
          ctx.lineTo(Math.cos(ang + Math.PI / 4) * p.size * 0.35, Math.sin(ang + Math.PI / 4) * p.size * 0.35);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'bubble') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.26, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'herb') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.55, p.life * 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

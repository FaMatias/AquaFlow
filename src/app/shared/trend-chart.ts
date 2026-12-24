import {
  Component,
  ElementRef,
  afterNextRender,
  effect,
  input,
  viewChild,
} from '@angular/core';

/** Gráfica de tendencia en canvas, sin librerías: línea, relleno y umbral. */
@Component({
  selector: 'app-trend-chart',
  template: `<canvas #canvas [attr.aria-label]="label()" role="img"></canvas>`,
  styles: `
    :host { display: block; width: 100%; min-width: 0; max-width: 100%; overflow: hidden; }
    canvas { display: block; width: 100%; max-width: 100%; height: 110px; }
  `,
})
export class TrendChart {
  readonly label = input.required<string>();
  readonly values = input.required<number[]>();
  readonly color = input('#38bdf8');
  readonly threshold = input<number | null>(null);
  readonly min = input<number | null>(null);
  readonly max = input<number | null>(null);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private ready = false;

  constructor() {
    afterNextRender(() => {
      this.ready = true;
      this.draw();
    });
    effect(() => {
      // Re-dibuja cuando cambian los datos o el umbral.
      this.values();
      this.threshold();
      if (this.ready) this.draw();
    });
  }

  private draw(): void {
    const canvas = this.canvas().nativeElement;
    const parent = canvas.parentElement;
    const width = parent?.clientWidth || 320;
    const height = 110;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const data = this.values();
    if (data.length < 2) return;

    const dark = document.documentElement.dataset['theme'] !== 'light';
    const grid = dark ? 'rgba(148,163,184,.16)' : 'rgba(15,23,42,.12)';
    const text = dark ? '#94a3b8' : '#64748b';

    let lo = this.min() ?? Math.min(...data);
    let hi = this.max() ?? Math.max(...data);
    const th = this.threshold();
    if (th !== null) {
      lo = Math.min(lo, th);
      hi = Math.max(hi, th);
    }
    if (hi - lo < 0.001) hi = lo + 1;
    const pad = (hi - lo) * 0.12;
    lo -= pad;
    hi += pad;

    const x = (i: number) => (i / (data.length - 1)) * (width - 8) + 4;
    const y = (v: number) => height - 14 - ((v - lo) / (hi - lo)) * (height - 26);

    ctx.strokeStyle = grid;
    ctx.lineWidth = 1;
    ctx.fillStyle = text;
    ctx.font = '10px system-ui, sans-serif';
    for (const frac of [0, 0.5, 1]) {
      const v = lo + (hi - lo) * frac;
      ctx.beginPath();
      ctx.moveTo(4, y(v));
      ctx.lineTo(width - 4, y(v));
      ctx.stroke();
      ctx.fillText(formatTick(v), 6, y(v) - 3);
    }

    if (th !== null) {
      ctx.strokeStyle = '#f87171';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(4, y(th));
      ctx.lineTo(width - 4, y(th));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Relleno bajo la curva.
    ctx.beginPath();
    data.forEach((v, i) => (i === 0 ? ctx.moveTo(x(i), y(v)) : ctx.lineTo(x(i), y(v))));
    ctx.lineTo(x(data.length - 1), height - 14);
    ctx.lineTo(x(0), height - 14);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(this.color(), 0.16);
    ctx.fill();

    ctx.beginPath();
    data.forEach((v, i) => (i === 0 ? ctx.moveTo(x(i), y(v)) : ctx.lineTo(x(i), y(v))));
    ctx.strokeStyle = this.color();
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    const last = data[data.length - 1];
    ctx.beginPath();
    ctx.arc(x(data.length - 1), y(last), 3.2, 0, Math.PI * 2);
    ctx.fillStyle = this.color();
    ctx.fill();
  }
}

function formatTick(v: number): string {
  return Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
}

function hexToRgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return `rgba(56,189,248,${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

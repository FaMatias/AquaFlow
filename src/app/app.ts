import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { DatePipe } from '@angular/common';
import { PlantService } from './core/plant.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, DatePipe],
  template: `
    <header class="topbar no-print">
      <a class="brand" routerLink="/">
        <span class="logo" aria-hidden="true">💧</span>
        <span>
          <strong>AquaFlow Control</strong>
          <small>Panel de potabilizadora · Fabricio Matías Toso</small>
        </span>
      </a>

      <nav aria-label="Secciones">
        <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Panel</a>
        <a routerLink="/historial" routerLinkActive="active">Historial</a>
        <a routerLink="/ajustes" routerLinkActive="active">Ajustes</a>
      </nav>

      <div class="actions">
        <div class="segmented" role="group" aria-label="Modo de uso">
          <button type="button" [attr.aria-pressed]="plant.mode() === 'operador'"
                  (click)="plant.setMode('operador')">Operador</button>
          <button type="button" [attr.aria-pressed]="plant.mode() === 'ingeniero'"
                  (click)="plant.setMode('ingeniero')">Ingeniero</button>
        </div>
        <button class="btn" type="button" (click)="plant.toggleTheme()"
                [attr.aria-label]="plant.theme() === 'dark' ? 'Pasar a tema claro' : 'Pasar a tema oscuro'">
          {{ plant.theme() === 'dark' ? '☀ Claro' : '☾ Oscuro' }}
        </button>
      </div>
    </header>

    <div class="sim-banner no-print" role="note">
      <strong>Datos simulados.</strong>
      Esto es una demo de portfolio: ningún valor viene de una planta real ni controla equipos.
      El historial se guarda solo en tu navegador (IndexedDB).
      <span class="clock">{{ plant.now() | date: 'dd/MM/yyyy HH:mm:ss' }}</span>
    </div>

    <main>
      <router-outlet />
    </main>

    <footer class="no-print">
      <p>
        AquaFlow Control — lo hice para mostrar cómo pienso una pantalla de planta:
        caudal, turbidez, cloro y niveles en vivo, alarmas con histéresis y
        tendencias que quedan guardadas. Angular standalone, signals y rutas lazy.
      </p>
    </footer>
  `,
  styles: `
    .topbar {
      position: sticky; top: 0; z-index: 10;
      display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: center;
      padding: 12px clamp(14px, 4vw, 36px);
      background: color-mix(in srgb, var(--bg-2) 88%, transparent);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--border);
    }
    .brand { display: flex; gap: 10px; align-items: center; color: var(--text); text-decoration: none; }
    .brand small { display: block; color: var(--muted); font-size: .78rem; }
    .logo { font-size: 1.7rem; }
    nav { display: flex; gap: 6px; margin-left: auto; }
    nav a {
      color: var(--muted); text-decoration: none; padding: 7px 13px; border-radius: 999px;
      border: 1px solid transparent; font-weight: 600; font-size: .92rem;
    }
    nav a.active { color: var(--text); border-color: var(--border); background: var(--card-2); }
    .actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .segmented { display: flex; border: 1px solid var(--border); border-radius: 999px; overflow: hidden; }
    .segmented button {
      border: 0; background: transparent; color: var(--muted);
      padding: 7px 14px; cursor: pointer; font-size: .88rem; font-weight: 600;
    }
    .segmented button[aria-pressed='true'] { background: var(--accent); color: #04263b; }
    :host-context([data-theme='light']) .segmented button[aria-pressed='true'] { color: #fff; }
    .sim-banner {
      margin: 14px clamp(14px, 4vw, 36px) 0; padding: 10px 14px;
      border: 1px dashed var(--warn); border-radius: 12px;
      color: var(--text); background: color-mix(in srgb, var(--warn) 10%, transparent);
      font-size: .9rem;
    }
    .clock { float: right; color: var(--muted); font-variant-numeric: tabular-nums; }
    main { padding: 18px clamp(14px, 4vw, 36px) 8px; max-width: 1440px; margin: 0 auto; width: 100%; }
    footer { padding: 8px clamp(14px, 4vw, 36px) 30px; color: var(--muted); font-size: .88rem;
      max-width: 1440px; margin: 0 auto; }
    @media (max-width: 640px) {
      .topbar { gap: 10px; padding: 10px 14px; }
      .brand { flex: 1 1 100%; min-width: 0; }
      .brand strong { font-size: 1.05rem; }
      .brand small { font-size: .72rem; }
      .logo { font-size: 1.35rem; }
      nav { order: 2; margin-left: 0; flex: 1 1 auto; }
      nav a { padding: 6px 10px; font-size: .86rem; }
      .actions { order: 3; flex: 1 1 100%; gap: 8px; }
      .segmented { flex: 1 1 auto; }
      .segmented button { flex: 1; padding: 7px 8px; }
      .sim-banner { margin: 12px 14px 0; font-size: .84rem; }
      .clock { float: none; display: block; margin-top: 4px; }
      main { padding: 14px 14px 8px; }
      footer { padding: 8px 14px 24px; }
    }
    @media print { main { padding: 0; } }
  `,
})
export class App {
  protected readonly plant = inject(PlantService);
}

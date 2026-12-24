import { Routes } from '@angular/router';

// Cada pantalla se carga recién cuando entrás (lazy), así el panel
// inicial viaja liviano.
export const routes: Routes = [
  {
    path: '',
    title: 'AquaFlow Control — Panel de planta',
    loadComponent: () => import('./features/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'historial',
    title: 'AquaFlow Control — Historial',
    loadComponent: () => import('./features/historial').then((m) => m.Historial),
  },
  {
    path: 'ajustes',
    title: 'AquaFlow Control — Ajustes',
    loadComponent: () => import('./features/ajustes').then((m) => m.Ajustes),
  },
  { path: '**', redirectTo: '' },
];

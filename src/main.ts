import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));

// PWA: registro el service worker solo en producción (https o localhost)
// para que la demo se pueda instalar y abrir sin conexión.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {
      // Si el navegador no lo permite, la app anda igual sin offline.
    });
  });
}

import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Hash en la URL: así la demo anda en GitHub Pages sin servidor
    // que reescriba rutas.
    provideRouter(routes, withHashLocation()),
  ],
};

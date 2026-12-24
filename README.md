# AquaFlow Control 💧

Soy Fabricio Matías Toso. Trabajé años en plantas de agua, entre tableros,
SCADA, laboratorio y turnos, y también programo. Este proyecto junta las dos
cosas: es el panel que me gustaría mirar cuando estoy de guardia en una
potabilizadora.

**Demo en vivo:** https://famatias.github.io/AquaFlow/

> Ojo: todos los datos son **simulados**. Ningún valor viene de una planta
> real y la página no controla ningún equipo. La simulación está armada para
> que se comporte parecido a una planta de verdad: si bajás la dosis de
> coagulante con el agua bruta turbia, la turbidez filtrada sube; si tratás
> más caudal del que sale a red, las cisternas se llenan.

## Qué hace

- **Panel en tiempo real** (actualiza cada segundo): caudal tratado, turbidez
  filtrada, cloro residual, pH, niveles de cisterna e índice de calidad,
  con gráficas de tendencia en canvas hechas a mano, sin librerías de charts.
- **Línea de tratamiento en SVG animado**: captación → coagulación →
  filtración → cloración → cisternas, con el estado de cada etapa.
- **Alarmas con histéresis**: turbidez alta, cloro bajo/alto, nivel
  bajo/alto y caudal alto. La alarma entra al cruzar el umbral y sale recién
  cuando el valor vuelve un porcentaje por dentro, así no parpadea en el borde.
- **Controles de operación**: caudal objetivo, dosis de coagulante y dosis
  de cloro, con respuesta inmediata de la simulación.
- **Modo operador / ingeniero**: el operador opera; el ingeniero ajusta
  umbrales de alarma, histéresis y setpoints de planta. En esta demo no hay
  contraseña, es solo la separación de roles en la pantalla.
- **Historial en IndexedDB**: eventos (alarmas, normalizaciones, ajustes) y
  tendencias cada 5 segundos, guardados en tu navegador. Sobreviven a la
  recarga, se pueden filtrar, exportar a CSV y borrar.
- **Tema claro y oscuro**, pensado para sala de control de noche y oficina de día.
- **PWA**: manifest + service worker propio, se puede instalar y abrir sin conexión.
- **Informe imprimible**: botón para imprimir o guardar como PDF con el
  estado de planta, alarmas activas y últimos eventos.

## Cómo está hecho

- **Angular 22** con componentes **standalone**, **signals** para todo el
  estado de proceso y **rutas lazy** (panel, historial y ajustes cargan por
  separado).
- Sin backend, sin claves de API y sin cuentas: todo corre en el navegador.
- El historial usa **IndexedDB** directo, sin librerías.
- Las gráficas son **canvas** propio y el esquema de planta es **SVG** con
  animación CSS.
- Rutas con hash para que la demo funcione en GitHub Pages sin servidor.

## Correrlo en tu máquina

```bash
npm install
npm start          # http://localhost:4200
```

## Compilar

```bash
npx ng build --base-href ./
```

La salida queda en `dist/AquaFlow/browser/`. En este repo dejo además la
copia compilada en `docs/`, lista para publicar con GitHub Pages
(Settings → Pages → Deploy from a branch → `main` / `/docs`).

## Qué sigue (fase 2, cuando tenga tiempo)

- Retrolavado de filtros manual y programado, con su efecto en la turbidez.
- Turnos y parte de novedades del operador.
- Exportar tendencias a CSV además de eventos.
- Simular una crecida del río y ver cómo aguanta la planta.

---

Fabricio Matías Toso — operador de planta (SCADA · agua · procesos) y
desarrollador full stack Java/Angular, desde Zaragoza.
Mi página: https://famatias.github.io

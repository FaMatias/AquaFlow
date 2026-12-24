import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { PlantService, type PlantEvent } from '../core/plant.service';
import { TrendChart } from '../shared/trend-chart';

type Filter = 'todos' | PlantEvent['type'];

@Component({
  selector: 'app-historial',
  imports: [DatePipe, DecimalPipe, TrendChart],
  template: `
    <article class="card" style="margin-bottom:16px">
      <h2>Tendencias guardadas</h2>
      <p class="sub">
        Se guarda un punto cada 5 segundos en IndexedDB, en tu navegador.
        Si recargás la página, el historial sigue acá. Nada sale de tu equipo.
      </p>
      <div class="charts">
        <div><h3>Caudal (m³/h)</h3>
          <app-trend-chart label="Historial de caudal" color="#38bdf8" [values]="series('flow')" /></div>
        <div><h3>Turbidez (NTU)</h3>
          <app-trend-chart label="Historial de turbidez" color="#2dd4bf" [values]="series('turbidity')" [min]="0" /></div>
        <div><h3>Cloro residual (mg/L)</h3>
          <app-trend-chart label="Historial de cloro" color="#fbbf24" [values]="series('chlorine')" [min]="0" /></div>
        <div><h3>Cisterna 1 (%)</h3>
          <app-trend-chart label="Historial de nivel" color="#818cf8" [values]="series('tank1')" [min]="0" [max]="100" /></div>
      </div>
      @if (stats(); as s) {
        <table>
          <tr><th>Variable</th><th>Mínimo</th><th>Media</th><th>Máximo</th></tr>
          <tr><td>Caudal (m³/h)</td><td>{{ s.flow.min | number: '1.0-0' }}</td><td>{{ s.flow.avg | number: '1.0-0' }}</td><td>{{ s.flow.max | number: '1.0-0' }}</td></tr>
          <tr><td>Turbidez (NTU)</td><td>{{ s.turbidity.min | number: '1.2-2' }}</td><td>{{ s.turbidity.avg | number: '1.2-2' }}</td><td>{{ s.turbidity.max | number: '1.2-2' }}</td></tr>
          <tr><td>Cloro (mg/L)</td><td>{{ s.chlorine.min | number: '1.2-2' }}</td><td>{{ s.chlorine.avg | number: '1.2-2' }}</td><td>{{ s.chlorine.max | number: '1.2-2' }}</td></tr>
        </table>
      }
    </article>

    <article class="card">
      <h2>Eventos</h2>
      <p class="sub">Alarmas, normalizaciones, cambios de modo y ajustes de controles.</p>
      <div class="row no-print">
        @for (f of filters; track f.id) {
          <button class="btn" type="button" [attr.aria-pressed]="filter() === f.id"
                  (click)="filter.set(f.id)">{{ f.label }}</button>
        }
        <span style="flex:1"></span>
        <button class="btn" type="button" (click)="exportCsv()">Exportar eventos CSV</button>
        <button class="btn" type="button" (click)="clear()">Borrar historial</button>
      </div>
      <div class="table-wrap">
        <table>
          <tr><th>Fecha y hora</th><th>Tipo</th><th>Mensaje</th></tr>
          @for (e of visibleEvents(); track $index) {
            <tr>
              <td style="white-space:nowrap">{{ e.ts | date: 'dd/MM/yyyy HH:mm:ss' }}</td>
              <td><span class="pill" [class.alarm]="e.type === 'alarma'"
                        [class.ok]="e.type === 'ok'"
                        [class.warn]="e.type === 'ajuste'">{{ e.type }}</span></td>
              <td>{{ e.message }}</td>
            </tr>
          } @empty {
            <tr><td colspan="3" class="sub">No hay eventos con este filtro todavía.</td></tr>
          }
        </table>
      </div>
    </article>
  `,
  styles: `
    .charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr)); gap: 18px; margin-bottom: 14px; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; align-items: center; }
    .table-wrap { overflow-x: auto; }
  `,
})
export class Historial {
  protected readonly plant = inject(PlantService);
  protected readonly filter = signal<Filter>('todos');
  protected readonly filters: { id: Filter; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'alarma', label: 'Alarmas' },
    { id: 'ok', label: 'Normalizaciones' },
    { id: 'ajuste', label: 'Ajustes' },
    { id: 'info', label: 'Info' },
  ];

  protected readonly visibleEvents = computed(() => {
    const f = this.filter();
    return this.plant.events().filter((e) => f === 'todos' || e.type === f);
  });

  protected readonly stats = computed(() => {
    const points = this.plant.trends();
    if (!points.length) return null;
    const of = (key: 'flow' | 'turbidity' | 'chlorine') => {
      const values = points.map((p) => p[key]);
      return {
        min: Math.min(...values),
        max: Math.max(...values),
        avg: values.reduce((a, b) => a + b, 0) / values.length,
      };
    };
    return { flow: of('flow'), turbidity: of('turbidity'), chlorine: of('chlorine') };
  });

  protected series(key: 'flow' | 'turbidity' | 'chlorine' | 'tank1'): number[] {
    return this.plant.trends().map((p) => p[key]);
  }

  protected exportCsv(): void {
    const rows = [
      'fecha;tipo;mensaje',
      ...this.plant.events().map(
        (e) => `${new Date(e.ts).toISOString()};${e.type};"${e.message.replaceAll('"', '""')}"`,
      ),
    ];
    const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aquaflow-eventos.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  protected async clear(): Promise<void> {
    if (confirm('¿Borrar eventos y tendencias guardados en este navegador?')) {
      await this.plant.clearHistory();
    }
  }
}

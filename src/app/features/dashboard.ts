import { Component, computed, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { PlantService } from '../core/plant.service';
import { TrendChart } from '../shared/trend-chart';

@Component({
  selector: 'app-dashboard',
  imports: [TrendChart, DecimalPipe, DatePipe],
  template: `
    <section class="print-only">
      <h1>AquaFlow Control — informe de planta (datos simulados)</h1>
      <p>Generado el {{ plant.now() | date: 'dd/MM/yyyy HH:mm:ss' }} · Modo {{ plant.mode() }}</p>
      <table>
        <tr><th>Variable</th><th>Valor</th><th>Objetivo / umbral</th></tr>
        <tr><td>Caudal tratado</td><td>{{ plant.flow() | number: '1.0-0' }} m³/h</td>
            <td>objetivo {{ plant.setpoints().flowTarget }} · alarma &gt; {{ plant.thresholds().flowHigh }}</td></tr>
        <tr><td>Turbidez filtrada</td><td>{{ plant.turbidity() | number: '1.2-2' }} NTU</td>
            <td>objetivo {{ plant.setpoints().turbidityTarget }} · alarma &gt; {{ plant.thresholds().turbidityHigh }}</td></tr>
        <tr><td>Cloro residual</td><td>{{ plant.chlorine() | number: '1.2-2' }} mg/L</td>
            <td>objetivo {{ plant.setpoints().chlorineTarget }} · rango {{ plant.thresholds().chlorineLow }}–{{ plant.thresholds().chlorineHigh }}</td></tr>
        <tr><td>Cisterna 1 / 2</td><td>{{ plant.tank1() | number: '1.0-0' }} % / {{ plant.tank2() | number: '1.0-0' }} %</td>
            <td>alarma &lt; {{ plant.thresholds().tankLow }} % o &gt; {{ plant.thresholds().tankHigh }} %</td></tr>
        <tr><td>Índice de calidad</td><td>{{ plant.qualityIndex() }} / 100</td><td>—</td></tr>
      </table>
      <h2>Alarmas activas</h2>
      @if (plant.activeAlarms().length) {
        <ul>@for (a of plant.activeAlarms(); track a.id) { <li>{{ a.label }}</li> }</ul>
      } @else { <p>Sin alarmas activas.</p> }
      <h2>Últimos eventos</h2>
      <ul>
        @for (e of plant.events().slice(0, 15); track $index) {
          <li>{{ e.ts | date: 'HH:mm:ss' }} — {{ e.message }}</li>
        }
      </ul>
    </section>

    @if (plant.activeAlarms().length) {
      <div class="alarm-banner no-print" role="alert">
        <strong>⚠ {{ plant.activeAlarms().length }} alarma(s) activa(s):</strong>
        @for (a of plant.activeAlarms(); track a.id) { <span>{{ a.label }}</span> }
      </div>
    }

    <div class="grid kpis">
      <article class="card">
        <div class="kpi-label">Caudal tratado</div>
        <div class="kpi-value">{{ plant.flow() | number: '1.0-0' }} <span class="kpi-unit">m³/h</span></div>
        <p class="sub">Salida a red {{ plant.demand() | number: '1.0-0' }} m³/h · objetivo {{ plant.setpoints().flowTarget }}</p>
        <app-trend-chart label="Tendencia de caudal" color="#38bdf8"
          [values]="series('flow')" [threshold]="plant.thresholds().flowHigh" />
      </article>

      <article class="card">
        <div class="kpi-label">Turbidez filtrada</div>
        <div class="kpi-value">{{ plant.turbidity() | number: '1.2-2' }} <span class="kpi-unit">NTU</span></div>
        <p class="sub">Agua bruta {{ plant.rawTurbidity() | number: '1.1-1' }} NTU · alarma &gt; {{ plant.thresholds().turbidityHigh }} NTU</p>
        <app-trend-chart label="Tendencia de turbidez" color="#2dd4bf"
          [values]="series('turbidity')" [threshold]="plant.thresholds().turbidityHigh" [min]="0" />
      </article>

      <article class="card">
        <div class="kpi-label">Cloro residual</div>
        <div class="kpi-value">{{ plant.chlorine() | number: '1.2-2' }} <span class="kpi-unit">mg/L</span></div>
        <p class="sub">pH {{ plant.ph() | number: '1.1-1' }} · rango {{ plant.thresholds().chlorineLow }}–{{ plant.thresholds().chlorineHigh }} mg/L</p>
        <app-trend-chart label="Tendencia de cloro residual" color="#fbbf24"
          [values]="series('chlorine')" [threshold]="plant.thresholds().chlorineHigh" [min]="0" />
      </article>

      <article class="card">
        <div class="kpi-label">Índice de calidad</div>
        <div class="kpi-value">{{ plant.qualityIndex() }}<span class="kpi-unit"> / 100</span></div>
        <p class="sub">Contra los setpoints del modo ingeniero, menos alarmas activas.</p>
        <div class="quality-bar" aria-hidden="true">
          <span [style.width.%]="plant.qualityIndex()"></span>
        </div>
        <p class="sub" style="margin-top:10px">
          <span class="pill" [class.ok]="!plant.activeAlarms().length" [class.alarm]="!!plant.activeAlarms().length">
            <span class="dot" [class.pulse]="plant.running()"></span>
            {{ plant.running() ? 'En vivo (simulado)' : 'En pausa' }}
          </span>
        </p>
      </article>
    </div>

    <div class="grid two">
      <article class="card">
        <h2>Línea de tratamiento</h2>
        <p class="sub">Captación → coagulación → filtración → cloración → cisternas → red.</p>
        <svg viewBox="0 0 720 150" class="flow-svg" role="img"
             aria-label="Esquema animado del flujo de la planta">
          <path class="flow-line" d="M70 70 H650" />
          @for (stage of plant.stages(); track stage.id; let i = $index) {
            <g [attr.transform]="'translate(' + (70 + i * 145) + ',70)'">
              <circle r="34" class="stage-circle" [attr.data-status]="stage.status" />
              <text y="-46" text-anchor="middle" class="stage-name">{{ stage.name }}</text>
              <text y="58" text-anchor="middle" class="stage-detail">{{ stage.detail }}</text>
              <text y="6" text-anchor="middle" class="stage-icon">{{ icons[i] }}</text>
            </g>
          }
        </svg>
        <div class="stage-pills">
          @for (stage of plant.stages(); track stage.id) {
            <span class="pill" [class.ok]="stage.status === 'ok'"
                  [class.warn]="stage.status === 'warn'"
                  [class.alarm]="stage.status === 'alarm'">
              {{ stage.name }}: {{ stage.status === 'ok' ? 'normal' : stage.status === 'warn' ? 'vigilar' : 'alarma' }}
            </span>
          }
        </div>
      </article>

      <article class="card">
        <h2>Cisternas</h2>
        <p class="sub">Alarma por debajo de {{ plant.thresholds().tankLow }} % o por encima de {{ plant.thresholds().tankHigh }} % (con histéresis).</p>
        <div class="tanks">
          @for (tank of tanks(); track tank.name) {
            <div class="tank-wrap">
              <div class="tank" [attr.aria-label]="tank.name + ' al ' + tank.level.toFixed(0) + ' por ciento'">
                <div class="tank-fill" [style.height.%]="tank.level"
                     [class.low]="tank.level < plant.thresholds().tankLow"
                     [class.high]="tank.level > plant.thresholds().tankHigh"></div>
                <span class="tank-mark low-mark" [style.bottom.%]="plant.thresholds().tankLow"></span>
                <span class="tank-mark high-mark" [style.bottom.%]="plant.thresholds().tankHigh"></span>
              </div>
              <strong>{{ tank.level | number: '1.0-0' }} %</strong>
              <span class="sub">{{ tank.name }}</span>
            </div>
          }
          <div class="tank-chart">
            <app-trend-chart label="Tendencia de niveles de cisterna" color="#818cf8"
              [values]="series('tank1')" [min]="0" [max]="100"
              [threshold]="plant.thresholds().tankHigh" />
            <p class="sub">Nivel de cisterna 1, última ventana de tendencias.</p>
          </div>
        </div>
      </article>
    </div>

    <div class="grid two no-print">
      <article class="card">
        <h2>Controles de operación</h2>
        <p class="sub">Mové los controles y mirá cómo responde la planta. Los umbrales y setpoints se tocan en modo ingeniero.</p>

        <label class="control">
          <span>Caudal objetivo <strong>{{ plant.flowSetpoint() }} m³/h</strong></span>
          <input type="range" min="200" max="750" step="5"
                 [value]="plant.flowSetpoint()"
                 (input)="plant.flowSetpoint.set(+$any($event.target).value)"
                 (change)="plant.logControl('Caudal objetivo a ' + plant.flowSetpoint() + ' m³/h')" />
        </label>

        <label class="control">
          <span>Dosis de coagulante <strong>{{ plant.coagulantDose() }} mg/L</strong></span>
          <input type="range" min="0" max="60" step="1"
                 [value]="plant.coagulantDose()"
                 (input)="plant.coagulantDose.set(+$any($event.target).value)"
                 (change)="plant.logControl('Dosis de coagulante a ' + plant.coagulantDose() + ' mg/L')" />
        </label>

        <label class="control">
          <span>Dosis de cloro <strong>{{ plant.chlorineDose() | number: '1.1-1' }} mg/L</strong></span>
          <input type="range" min="0" max="2.5" step="0.1"
                 [value]="plant.chlorineDose()"
                 (input)="plant.chlorineDose.set(+$any($event.target).value)"
                 (change)="plant.logControl('Dosis de cloro a ' + plant.chlorineDose().toFixed(1) + ' mg/L')" />
        </label>

        <div class="row">
          <button class="btn" type="button" (click)="plant.toggleRunning()">
            {{ plant.running() ? 'Pausar simulación' : 'Reanudar simulación' }}
          </button>
          <button class="btn primary" type="button" (click)="print()">Imprimir / guardar PDF</button>
        </div>
      </article>

      <article class="card">
        <h2>Alarmas y últimos eventos</h2>
        <p class="sub">Con histéresis del {{ plant.thresholds().hysteresisPct }} %: la alarma no parpadea en el borde del umbral.</p>
        <ul class="alarms">
          @for (a of plant.alarms(); track a.id) {
            <li>
              <span class="pill" [class.ok]="!a.active" [class.alarm]="a.active">
                {{ a.active ? 'ACTIVA' : 'normal' }}
              </span>
              <span>{{ a.label }}
                @if (a.active && a.since) { <small>· desde {{ a.since | date: 'HH:mm:ss' }}</small> }
              </span>
            </li>
          }
        </ul>
        <ul class="events">
          @for (e of plant.events().slice(0, 6); track $index) {
            <li><time>{{ e.ts | date: 'HH:mm:ss' }}</time> {{ e.message }}</li>
          } @empty {
            <li class="sub">Todavía no hay eventos.</li>
          }
        </ul>
      </article>
    </div>
  `,
  styles: `
    .grid { display: grid; gap: 16px; margin-bottom: 16px; }
    .kpis { grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); }
    .two { grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); }
    .alarm-banner {
      display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center;
      background: var(--alarm); color: #fff; border-radius: 14px;
      padding: 12px 16px; margin-bottom: 16px; font-weight: 600;
    }
    .quality-bar { height: 12px; border-radius: 999px; background: var(--bg); overflow: hidden; border: 1px solid var(--border); }
    .quality-bar span { display: block; height: 100%; background: linear-gradient(90deg, var(--accent), var(--accent-2)); transition: width .6s; }
    .flow-svg { width: 100%; height: auto; }
    .stage-circle { fill: var(--card-2); stroke: var(--ok); stroke-width: 3; }
    .stage-circle[data-status='warn'] { stroke: var(--warn); }
    .stage-circle[data-status='alarm'] { stroke: var(--alarm); }
    .stage-name { fill: var(--text); font-size: 15px; font-weight: 700; }
    .stage-detail { fill: var(--muted); font-size: 12px; }
    .stage-icon { font-size: 22px; }
    .stage-pills { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
    .tanks { display: flex; flex-wrap: wrap; gap: 16px 22px; align-items: flex-end; min-width: 0; }
    .tank-wrap { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .tank {
      position: relative; width: 74px; height: 150px; overflow: hidden;
      border: 2px solid var(--border); border-radius: 10px 10px 14px 14px; background: var(--bg);
    }
    .tank-fill {
      position: absolute; bottom: 0; left: 0; right: 0;
      background: linear-gradient(180deg, var(--accent), #0369a1);
      transition: height 1s linear;
    }
    .tank-fill.low { background: linear-gradient(180deg, var(--warn), #b45309); }
    .tank-fill.high { background: linear-gradient(180deg, var(--alarm), #991b1b); }
    .tank-mark { position: absolute; left: 0; right: 0; border-top: 2px dashed var(--alarm); }
    .tank-chart { flex: 1 1 180px; min-width: 0; max-width: 100%; }
    .control { display: block; margin: 14px 0; }
    .control span { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
    .alarms, .events { list-style: none; margin: 0; padding: 0; }
    .alarms li { display: flex; gap: 10px; align-items: center; padding: 6px 0; border-bottom: 1px solid var(--border); }
    .events { margin-top: 12px; color: var(--muted); font-size: .88rem; }
    .events li { padding: 4px 0; }
    .events time { font-variant-numeric: tabular-nums; color: var(--text); }
    @media (max-width: 640px) {
      .grid { gap: 12px; margin-bottom: 12px; }
      .kpis, .two { grid-template-columns: minmax(0, 1fr); }
      .tanks { justify-content: center; }
      .tank { width: 64px; height: 132px; }
      .tank-chart { flex-basis: 100%; }
      .stage-pills .pill { font-size: .72rem; padding: 3px 8px; }
      .alarms li { align-items: flex-start; }
    }
    @media print { .grid { display: block; } .card { margin-bottom: 12px; } }
  `,
})
export class Dashboard {
  protected readonly plant = inject(PlantService);
  protected readonly icons = ['🌊', '🧪', '▦', '✦', '🛢'];

  protected readonly tanks = computed(() => [
    { name: 'Cisterna 1', level: this.plant.tank1() },
    { name: 'Cisterna 2', level: this.plant.tank2() },
  ]);

  protected series(key: 'flow' | 'turbidity' | 'chlorine' | 'tank1'): number[] {
    return this.plant.trends().map((p) => p[key]);
  }

  protected print(): void {
    window.print();
  }
}

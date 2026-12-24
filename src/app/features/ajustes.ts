import { Component, inject } from '@angular/core';
import { PlantService, type Setpoints, type Thresholds } from '../core/plant.service';

interface Field<T> {
  key: keyof T & string;
  label: string;
  unit: string;
  step: number;
  min: number;
  max: number;
  help: string;
}

@Component({
  selector: 'app-ajustes',
  template: `
    @if (plant.mode() !== 'ingeniero') {
      <article class="card" style="margin-bottom:16px">
        <h2>Estás en modo operador</h2>
        <p class="sub">
          Podés mirar los umbrales y setpoints, pero no cambiarlos. Para ajustarlos,
          pasá a modo ingeniero con el botón de arriba. Es una demo: no hay contraseña
          ni seguridad real detrás, solo separa las dos formas de usar la pantalla.
        </p>
        <button class="btn primary" type="button" (click)="plant.setMode('ingeniero')">
          Pasar a modo ingeniero
        </button>
      </article>
    }

    <div class="grid">
      <article class="card">
        <h2>Umbrales de alarma</h2>
        <p class="sub">Al cruzar el umbral entra la alarma; sale recién cuando el valor vuelve la histéresis por dentro.</p>
        @for (f of thresholdFields; track f.key) {
          <label class="field">
            <span>{{ f.label }} <small>{{ f.help }}</small></span>
            <span class="input-wrap">
              <input type="number" [step]="f.step" [min]="f.min" [max]="f.max"
                     [disabled]="plant.mode() !== 'ingeniero'"
                     [value]="plant.thresholds()[f.key]"
                     (change)="setThreshold(f, $event)" />
              <em>{{ f.unit }}</em>
            </span>
          </label>
        }
      </article>

      <article class="card">
        <h2>Setpoints de planta</h2>
        <p class="sub">Son los objetivos contra los que calculo el índice de calidad del panel.</p>
        @for (f of setpointFields; track f.key) {
          <label class="field">
            <span>{{ f.label }} <small>{{ f.help }}</small></span>
            <span class="input-wrap">
              <input type="number" [step]="f.step" [min]="f.min" [max]="f.max"
                     [disabled]="plant.mode() !== 'ingeniero'"
                     [value]="plant.setpoints()[f.key]"
                     (change)="setSetpoint(f, $event)" />
              <em>{{ f.unit }}</em>
            </span>
          </label>
        }

        <h3 style="margin-top:22px">Cómo se comporta la simulación</h3>
        <ul class="notes">
          <li>Si bajás la dosis de coagulante con el agua bruta turbia, la turbidez filtrada sube.</li>
          <li>Si subís mucho el caudal, los filtros sufren y el cloro residual cae.</li>
          <li>Si tratás más caudal del que sale a red, las cisternas se llenan; si no, se vacían.</li>
          <li>Probá bajar el umbral de turbidez a 0,35 NTU y mirá entrar y salir la alarma sin parpadear.</li>
        </ul>

        <button class="btn" type="button" [disabled]="plant.mode() !== 'ingeniero'"
                (click)="plant.resetConfiguration()">
          Restablecer valores de fábrica
        </button>
      </article>
    </div>
  `,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); gap: 16px; }
    .field {
      display: flex; justify-content: space-between; align-items: center; gap: 14px;
      padding: 10px 0; border-bottom: 1px solid var(--border);
    }
    .field small { display: block; color: var(--muted); margin-top: 2px; }
    .input-wrap { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
    .input-wrap em { color: var(--muted); font-style: normal; font-size: .85rem; min-width: 44px; }
    .notes { color: var(--muted); padding-left: 18px; line-height: 1.55; }
  `,
})
export class Ajustes {
  protected readonly plant = inject(PlantService);

  protected readonly thresholdFields: Field<Thresholds>[] = [
    { key: 'turbidityHigh', label: 'Turbidez máxima', unit: 'NTU', step: 0.05, min: 0.1, max: 5, help: 'A la salida de filtros' },
    { key: 'chlorineLow', label: 'Cloro residual mínimo', unit: 'mg/L', step: 0.05, min: 0, max: 2, help: 'Por debajo, riesgo sanitario' },
    { key: 'chlorineHigh', label: 'Cloro residual máximo', unit: 'mg/L', step: 0.05, min: 0.1, max: 3, help: 'Por encima, sobredosificación' },
    { key: 'tankLow', label: 'Nivel bajo de cisterna', unit: '%', step: 1, min: 1, max: 60, help: 'Cualquiera de las dos cisternas' },
    { key: 'tankHigh', label: 'Nivel alto de cisterna', unit: '%', step: 1, min: 50, max: 99, help: 'Riesgo de rebalse' },
    { key: 'flowHigh', label: 'Caudal máximo', unit: 'm³/h', step: 10, min: 200, max: 900, help: 'Capacidad de la línea' },
    { key: 'hysteresisPct', label: 'Histéresis', unit: '%', step: 1, min: 0, max: 40, help: 'Banda muerta para rearmar alarmas' },
  ];

  protected readonly setpointFields: Field<Setpoints>[] = [
    { key: 'flowTarget', label: 'Caudal objetivo', unit: 'm³/h', step: 10, min: 100, max: 800, help: 'Producción buscada' },
    { key: 'turbidityTarget', label: 'Turbidez objetivo', unit: 'NTU', step: 0.05, min: 0.05, max: 2, help: 'Calidad buscada a la salida' },
    { key: 'chlorineTarget', label: 'Cloro objetivo', unit: 'mg/L', step: 0.05, min: 0.05, max: 2, help: 'Residual buscado en red' },
  ];

  protected setThreshold(field: Field<Thresholds>, event: Event): void {
    const value = clampInput(event, field);
    this.plant.updateThresholds({ [field.key]: value });
    this.plant.logControl(`Umbral «${field.label}» a ${value} ${field.unit} (modo ingeniero)`);
  }

  protected setSetpoint(field: Field<Setpoints>, event: Event): void {
    const value = clampInput(event, field);
    this.plant.updateSetpoints({ [field.key]: value });
    this.plant.logControl(`Setpoint «${field.label}» a ${value} ${field.unit} (modo ingeniero)`);
  }
}

function clampInput<T>(event: Event, field: Field<T>): number {
  const input = event.target as HTMLInputElement;
  const value = Math.min(field.max, Math.max(field.min, Number(input.value) || field.min));
  input.value = String(value);
  return value;
}

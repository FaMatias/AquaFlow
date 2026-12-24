import { Injectable, computed, signal } from '@angular/core';

export type Mode = 'operador' | 'ingeniero';
export type Theme = 'dark' | 'light';

export interface Thresholds {
  turbidityHigh: number; // NTU a la salida de filtros
  chlorineLow: number; // mg/L
  chlorineHigh: number; // mg/L
  tankLow: number; // %
  tankHigh: number; // %
  flowHigh: number; // m3/h
  hysteresisPct: number; // % del umbral para rearmar la alarma
}

export interface Setpoints {
  flowTarget: number; // m3/h objetivo de planta
  turbidityTarget: number; // NTU objetivo
  chlorineTarget: number; // mg/L objetivo
}

export interface PlantEvent {
  id?: number;
  ts: number;
  type: 'alarma' | 'ok' | 'info' | 'ajuste';
  message: string;
}

export interface TrendPoint {
  id?: number;
  ts: number;
  flow: number;
  turbidity: number;
  chlorine: number;
  tank1: number;
  tank2: number;
}

export interface AlarmState {
  id: string;
  label: string;
  active: boolean;
  since: number | null;
}

const DEFAULT_THRESHOLDS: Thresholds = {
  turbidityHigh: 1.0,
  chlorineLow: 0.2,
  chlorineHigh: 1.0,
  tankLow: 20,
  tankHigh: 92,
  flowHigh: 650,
  hysteresisPct: 8,
};

const DEFAULT_SETPOINTS: Setpoints = {
  flowTarget: 480,
  turbidityTarget: 0.3,
  chlorineTarget: 0.55,
};

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
function noise(scale: number): number {
  return (Math.random() - 0.5) * 2 * scale;
}
function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Simulación de una planta potabilizadora.
 * Los valores son inventados a propósito: sirven para probar la pantalla,
 * las alarmas y las tendencias sin tocar ningún SCADA real.
 */
@Injectable({ providedIn: 'root' })
export class PlantService {
  // --- Estado de proceso (signals) ---
  readonly running = signal(true);
  readonly tick = signal(0);
  readonly now = signal(Date.now());

  readonly flow = signal(472); // m3/h caudal tratado
  readonly rawTurbidity = signal(18.4); // NTU agua bruta
  readonly turbidity = signal(0.32); // NTU agua filtrada
  readonly chlorine = signal(0.54); // mg/L cloro residual
  readonly ph = signal(7.4);
  readonly tank1 = signal(68); // % cisterna 1
  readonly tank2 = signal(57); // % cisterna 2
  readonly filterHeadLoss = signal(1.8); // m.c.a. pérdida de carga en filtros
  readonly demand = signal(430); // m3/h salida a red

  // --- Controles que toca el operador ---
  readonly flowSetpoint = signal(480); // m3/h
  readonly coagulantDose = signal(28); // mg/L
  readonly chlorineDose = signal(1.1); // mg/L

  // --- Modo, tema y configuración ---
  readonly mode = signal<Mode>((localStorage.getItem('aquaflow-mode') as Mode) || 'operador');
  readonly theme = signal<Theme>((localStorage.getItem('aquaflow-theme') as Theme) || 'dark');
  readonly thresholds = signal<Thresholds>(load('aquaflow-thresholds', DEFAULT_THRESHOLDS));
  readonly setpoints = signal<Setpoints>(load('aquaflow-setpoints', DEFAULT_SETPOINTS));

  readonly alarms = signal<AlarmState[]>([
    { id: 'turbidity', label: 'Turbidez alta a la salida de filtros', active: false, since: null },
    { id: 'chlorine-low', label: 'Cloro residual bajo', active: false, since: null },
    { id: 'chlorine-high', label: 'Cloro residual alto', active: false, since: null },
    { id: 'tank-low', label: 'Nivel bajo en cisterna', active: false, since: null },
    { id: 'tank-high', label: 'Nivel alto en cisterna', active: false, since: null },
    { id: 'flow-high', label: 'Caudal por encima del umbral', active: false, since: null },
  ]);
  readonly activeAlarms = computed(() => this.alarms().filter((a) => a.active));

  readonly events = signal<PlantEvent[]>([]);
  readonly trends = signal<TrendPoint[]>([]);

  readonly qualityIndex = computed(() => {
    const t = this.setpoints();
    let score = 100;
    score -= clamp(Math.abs(this.turbidity() - t.turbidityTarget) * 45, 0, 45);
    score -= clamp(Math.abs(this.chlorine() - t.chlorineTarget) * 55, 0, 40);
    score -= this.activeAlarms().length * 6;
    return Math.round(clamp(score, 0, 100));
  });

  readonly stages = computed(() => {
    const th = this.thresholds();
    return [
      {
        id: 'captacion',
        name: 'Captación',
        detail: `${this.rawTurbidity().toFixed(1)} NTU en bruto`,
        status: this.rawTurbidity() > 45 ? 'warn' : 'ok',
      },
      {
        id: 'coagulacion',
        name: 'Coagulación',
        detail: `${this.coagulantDose().toFixed(0)} mg/L de coagulante`,
        status: this.coagulantDose() < 14 && this.rawTurbidity() > 25 ? 'warn' : 'ok',
      },
      {
        id: 'filtracion',
        name: 'Filtración',
        detail: `${this.turbidity().toFixed(2)} NTU · Δh ${this.filterHeadLoss().toFixed(1)} m`,
        status: this.turbidity() > th.turbidityHigh ? 'alarm' : this.turbidity() > th.turbidityHigh * 0.75 ? 'warn' : 'ok',
      },
      {
        id: 'cloracion',
        name: 'Cloración',
        detail: `${this.chlorine().toFixed(2)} mg/L residual`,
        status:
          this.chlorine() < th.chlorineLow || this.chlorine() > th.chlorineHigh
            ? 'alarm'
            : 'ok',
      },
      {
        id: 'cisternas',
        name: 'Cisternas',
        detail: `${this.tank1().toFixed(0)} % / ${this.tank2().toFixed(0)} %`,
        status:
          Math.min(this.tank1(), this.tank2()) < th.tankLow ||
          Math.max(this.tank1(), this.tank2()) > th.tankHigh
            ? 'alarm'
            : 'ok',
      },
    ] as const;
  });

  private dbPromise: Promise<IDBDatabase> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.applyTheme(this.theme());
    this.seedTrends();
    void this.restoreFromDb();
    this.timer = setInterval(() => {
      if (this.running()) this.step();
    }, 1000);
  }

  // ---------------------------------------------------------------- proceso
  private step(): void {
    const t = this.tick() + 1;
    this.tick.set(t);
    this.now.set(Date.now());

    // Caudal: sigue al setpoint del operador con inercia.
    const flow = clamp(
      this.flow() + (this.flowSetpoint() - this.flow()) * 0.12 + noise(4),
      120,
      800,
    );
    this.flow.set(flow);

    // Agua bruta: varía despacio, con alguna subida ocasional.
    const rawTarget = 20 + 11 * Math.sin(t / 90) + (Math.random() < 0.01 ? 22 : 0);
    const raw = clamp(this.rawTurbidity() + (rawTarget - this.rawTurbidity()) * 0.03 + noise(0.7), 4, 85);
    this.rawTurbidity.set(raw);

    // Turbidez filtrada: mejora con dosis de coagulante, empeora con
    // caudal alto y con los filtros cargados (pérdida de carga).
    const headLoss = clamp(this.filterHeadLoss() + 0.004 + noise(0.01), 0.8, 3.4);
    this.filterHeadLoss.set(headLoss > 3.3 ? 0.9 : headLoss); // retrolavado
    const turbTarget =
      0.12 +
      raw * 0.012 * Math.exp(-this.coagulantDose() / 26) +
      Math.max(0, flow - 560) * 0.0016 +
      Math.max(0, this.filterHeadLoss() - 2.4) * 0.22;
    this.turbidity.set(clamp(this.turbidity() + (turbTarget - this.turbidity()) * 0.18 + noise(0.025), 0.05, 3.5));

    // Cloro residual: dosis menos demanda (turbidez y caudal consumen cloro).
    const chlorineTarget = this.chlorineDose() * 0.72 - this.turbidity() * 0.14 - flow * 0.00012;
    this.chlorine.set(clamp(this.chlorine() + (chlorineTarget - this.chlorine()) * 0.14 + noise(0.015), 0, 2.2));

    this.ph.set(clamp(7.4 + 0.18 * Math.sin(t / 140) + noise(0.02), 6.8, 8.1));

    // Demanda de red y niveles: si trato más de lo que sale, suben.
    const demand = clamp(445 + 95 * Math.sin(t / 160 + 1.2) + noise(6), 240, 680);
    this.demand.set(demand);
    const balance = (flow - demand) / 900; // % por segundo, aprox.
    this.tank1.set(clamp(this.tank1() + balance + noise(0.02), 2, 99));
    this.tank2.set(clamp(this.tank2() + balance * 0.82 + noise(0.02), 2, 99));

    this.evaluateAlarms();

    const point: TrendPoint = {
      ts: Date.now(),
      flow: round(flow),
      turbidity: round(this.turbidity(), 3),
      chlorine: round(this.chlorine(), 3),
      tank1: round(this.tank1(), 1),
      tank2: round(this.tank2(), 1),
    };
    this.trends.update((list) => [...list.slice(-179), point]);
    if (t % 5 === 0) void this.dbPut('trends', point);
  }

  private seedTrends(): void {
    const points: TrendPoint[] = [];
    const start = Date.now() - 90_000;
    for (let i = 0; i < 90; i++) {
      points.push({
        ts: start + i * 1000,
        flow: round(470 + 18 * Math.sin(i / 14) + noise(5)),
        turbidity: round(0.32 + 0.07 * Math.sin(i / 11) + noise(0.02), 3),
        chlorine: round(0.54 + 0.05 * Math.sin(i / 17) + noise(0.012), 3),
        tank1: round(66 + i * 0.02 + noise(0.2), 1),
        tank2: round(55 + i * 0.018 + noise(0.2), 1),
      });
    }
    this.trends.set(points);
  }

  // ---------------------------------------------------------------- alarmas
  /**
   * Histéresis: la alarma entra al cruzar el umbral y no sale hasta que el
   * valor vuelve un porcentaje por dentro. Sin esto, un valor justo en el
   * borde hace parpadear la alarma cada segundo.
   */
  private evaluateAlarms(): void {
    const th = this.thresholds();
    const h = th.hysteresisPct / 100;
    const minTank = Math.min(this.tank1(), this.tank2());
    const maxTank = Math.max(this.tank1(), this.tank2());

    this.setAlarm('turbidity', this.turbidity() > th.turbidityHigh, this.turbidity() < th.turbidityHigh * (1 - h),
      `${this.turbidity().toFixed(2)} NTU (umbral ${th.turbidityHigh} NTU)`);
    this.setAlarm('chlorine-low', this.chlorine() < th.chlorineLow, this.chlorine() > th.chlorineLow * (1 + h),
      `${this.chlorine().toFixed(2)} mg/L (mínimo ${th.chlorineLow} mg/L)`);
    this.setAlarm('chlorine-high', this.chlorine() > th.chlorineHigh, this.chlorine() < th.chlorineHigh * (1 - h),
      `${this.chlorine().toFixed(2)} mg/L (máximo ${th.chlorineHigh} mg/L)`);
    this.setAlarm('tank-low', minTank < th.tankLow, minTank > th.tankLow * (1 + h),
      `cisterna al ${minTank.toFixed(0)} % (mínimo ${th.tankLow} %)`);
    this.setAlarm('tank-high', maxTank > th.tankHigh, maxTank < th.tankHigh * (1 - h),
      `cisterna al ${maxTank.toFixed(0)} % (máximo ${th.tankHigh} %)`);
    this.setAlarm('flow-high', this.flow() > th.flowHigh, this.flow() < th.flowHigh * (1 - h),
      `${this.flow().toFixed(0)} m³/h (umbral ${th.flowHigh} m³/h)`);
  }

  private setAlarm(id: string, turnOn: boolean, turnOff: boolean, detail: string): void {
    const current = this.alarms().find((a) => a.id === id);
    if (!current) return;
    if (!current.active && turnOn) {
      this.alarms.update((list) =>
        list.map((a) => (a.id === id ? { ...a, active: true, since: Date.now() } : a)),
      );
      this.log('alarma', `${current.label}: ${detail}`);
    } else if (current.active && turnOff) {
      this.alarms.update((list) =>
        list.map((a) => (a.id === id ? { ...a, active: false, since: null } : a)),
      );
      this.log('ok', `Se normalizó: ${current.label.toLowerCase()} (${detail})`);
    }
  }

  // ---------------------------------------------------------------- acciones
  setMode(mode: Mode): void {
    if (mode === this.mode()) return;
    this.mode.set(mode);
    localStorage.setItem('aquaflow-mode', mode);
    this.log('info', `Cambio a modo ${mode}`);
  }

  toggleTheme(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    localStorage.setItem('aquaflow-theme', next);
    this.applyTheme(next);
  }

  private applyTheme(theme: Theme): void {
    document.documentElement.dataset['theme'] = theme;
  }

  toggleRunning(): void {
    this.running.update((v) => !v);
    this.log('info', this.running() ? 'Simulación reanudada' : 'Simulación en pausa');
  }

  logControl(message: string): void {
    this.log('ajuste', message);
  }

  updateThresholds(patch: Partial<Thresholds>): void {
    this.thresholds.update((th) => ({ ...th, ...patch }));
    localStorage.setItem('aquaflow-thresholds', JSON.stringify(this.thresholds()));
    this.evaluateAlarms();
  }

  updateSetpoints(patch: Partial<Setpoints>): void {
    this.setpoints.update((sp) => ({ ...sp, ...patch }));
    localStorage.setItem('aquaflow-setpoints', JSON.stringify(this.setpoints()));
  }

  resetConfiguration(): void {
    this.thresholds.set({ ...DEFAULT_THRESHOLDS });
    this.setpoints.set({ ...DEFAULT_SETPOINTS });
    localStorage.removeItem('aquaflow-thresholds');
    localStorage.removeItem('aquaflow-setpoints');
    this.log('ajuste', 'Umbrales y setpoints restablecidos a los valores de fábrica');
    this.evaluateAlarms();
  }

  log(type: PlantEvent['type'], message: string): void {
    const event: PlantEvent = { ts: Date.now(), type, message };
    this.events.update((list) => [event, ...list].slice(0, 300));
    void this.dbPut('events', event);
  }

  async clearHistory(): Promise<void> {
    this.events.set([]);
    const db = await this.db();
    await Promise.all([clearStore(db, 'events'), clearStore(db, 'trends')]);
    this.log('info', 'Historial borrado por el usuario');
  }

  // -------------------------------------------------------------- IndexedDB
  private db(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('aquaflow-control', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('events')) {
            db.createObjectStore('events', { keyPath: 'id', autoIncrement: true });
          }
          if (!db.objectStoreNames.contains('trends')) {
            db.createObjectStore('trends', { keyPath: 'id', autoIncrement: true });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return this.dbPromise;
  }

  private async dbPut(store: 'events' | 'trends', value: PlantEvent | TrendPoint): Promise<void> {
    try {
      const db = await this.db();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).add(value);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Si el navegador bloquea IndexedDB la demo sigue igual, en memoria.
    }
  }

  private async restoreFromDb(): Promise<void> {
    try {
      const db = await this.db();
      const [events, trends] = await Promise.all([
        getAll<PlantEvent>(db, 'events'),
        getAll<TrendPoint>(db, 'trends'),
      ]);
      if (events.length) {
        this.events.set(events.sort((a, b) => b.ts - a.ts).slice(0, 300));
      } else {
        this.log('info', 'Arranque de AquaFlow Control (datos simulados)');
      }
      if (trends.length > 20) {
        this.trends.set(trends.sort((a, b) => a.ts - b.ts).slice(-180));
      }
    } catch {
      this.log('info', 'Arranque de AquaFlow Control (datos simulados, sin IndexedDB)');
    }
  }
}

function round(v: number, digits = 0): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

function getAll<T>(db: IDBDatabase, store: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readonly').objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

function clearStore(db: IDBDatabase, store: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

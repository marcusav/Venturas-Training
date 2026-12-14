/**
 * Plano de treino atual. Fica em código para ser fácil de revisar e versionar:
 * o treinador (Claude) atualiza este arquivo quando ajusta a planilha.
 */

export const ATHLETE_GOAL =
  "Saúde e conseguir fazer 1 longo de 15 km por mês. Sem prova-alvo. 3 corridas/semana, longo no sábado (dias ajustáveis no app).";

export const TARGET = {
  z2HrMax: 145,
  z2HrMin: 130,
  /** Z3 (tiros do intervalado), zonas do Strava. */
  z3HrMin: 146,
  z3HrMax: 159,
  note: "A FC manda, não o pace. Em Z2 o pace é livre (provavelmente 6:50–7:20/km no calor do Rio).",
};

export type WorkoutType = "Rodagem leve" | "Leve + strides" | "Intervalado Z3" | "Longo" | "Longo 15 km";

export interface Workout {
  date: string; // YYYY-MM-DD (horário local)
  type: WorkoutType;
  km: number;
  structure: string;
  target: string;
  /** Data original da planilha (chave das personalizações). */
  plannedDate: string;
  /** Km original da planilha. */
  plannedKm: number;
  skipped?: boolean;
}

export interface PlanWeek {
  start: string; // segunda-feira
  label: string;
  deload?: boolean;
  workouts: Workout[];
}

/** Dias da semana (0 = domingo … 6 = sábado) das 3 corridas. */
export interface TrainingDays {
  easy1: number;
  easy2: number;
  long: number;
}

export const DEFAULT_DAYS: TrainingDays = { easy1: 2, easy2: 4, long: 6 };

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

/** Personalização de um treino, feita pelo atleta no app. */
export interface WorkoutOverride {
  plannedDate: string;
  date?: string | null; // mover para outro dia da mesma semana
  km?: number | null;
  skipped?: boolean;
}

const br = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

const Z2 = `Z2: FC ${TARGET.z2HrMin}–${TARGET.z2HrMax} bpm, pace livre`;
const Z3_TIROS = `Tiros em Z3: FC ${TARGET.z3HrMin}–${TARGET.z3HrMax} bpm; aquecimento, trote e desaquecimento em Z2 (até ${TARGET.z2HrMax}). Na esteira, guie pela FC`;

function targetFor(type: WorkoutType): string {
  if (type === "Leve + strides") return `${Z2}; strides sem forçar`;
  if (type === "Intervalado Z3") return Z3_TIROS;
  return Z2;
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Dia da semana (0 = domingo) de uma data YYYY-MM-DD. */
export function weekdayOf(iso: string): number {
  return new Date(`${iso.slice(0, 10)}T12:00:00Z`).getUTCDay();
}

/** Deslocamento a partir da segunda-feira (segunda = 0 … domingo = 6). */
const offsetOf = (weekday: number) => (weekday + 6) % 7;

export function validDays(d: TrainingDays): boolean {
  const all = [d.easy1, d.easy2, d.long];
  return all.every((x) => Number.isInteger(x) && x >= 0 && x <= 6) && new Set(all).size === 3;
}

export function structureFor(type: WorkoutType, km: number): string {
  switch (type) {
    case "Rodagem leve":
      return km > 2 ? `1 km trote bem leve, ${br(km - 1.5)} km contínuo, 0,5 km solto` : "Trote leve contínuo";
    case "Leve + strides":
      return km > 2
        ? `1 km aquecimento, ${br(km - 1.5)} km Z2, 4×20 s strides soltos, 0,5 km solto`
        : "Trote leve + 4×20 s strides soltos";
    case "Intervalado Z3":
      return `10 min aquecimento em Z2 (FC até ${TARGET.z2HrMax}), 3×4 min em Z3 (FC ${TARGET.z3HrMin}–${TARGET.z3HrMax}) com 2 min de trote entre os tiros, 5 min desaquecimento. ~30 min no total. Se a FC passar de ${TARGET.z3HrMax}, diminua a velocidade`;
    case "Longo 15 km":
      return "Tudo em Z2. Hidratação a cada 20–25 min. Caminhe 30 s se a FC passar de 145";
    case "Longo":
      return "Tudo em Z2. Caminhe 30 s se a FC passar de 145. Saia cedo por causa do calor";
  }
}

interface WeekTemplate {
  start: string;
  label: string;
  easy1: number;
  easy2: number;
  long: number;
  deload?: boolean;
  /** Dias fixos só desta semana (sobrepõe a preferência). */
  days?: TrainingDays;
  /**
   * Estrutura do intervalado da semana. Se definida, uma das rodagens vira "Intervalado Z3"
   * (a 1ª; a 2ª se a 1ª cair na véspera do longo), mantendo os dias escolhidos no app.
   */
  interval?: string;
  /** Treinos fixos só desta semana (substitui easy1/easy2/long e os dias). */
  custom?: { weekday: number; type: WorkoutType; km: number; structure?: string }[];
}

function makeWorkout(date: string, type: WorkoutType, km: number): Workout {
  return {
    date,
    type,
    km,
    structure: structureFor(type, km),
    target: targetFor(type),
    plannedDate: date,
    plannedKm: km,
  };
}

function buildWeek(t: WeekTemplate, prefs: TrainingDays): PlanWeek {
  if (t.custom) {
    const workouts = t.custom
      .map((c) => {
        const w = makeWorkout(addDays(t.start, offsetOf(c.weekday)), c.type, c.km);
        return c.structure ? { ...w, structure: c.structure } : w;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
    return { start: t.start, label: t.label, deload: t.deload, workouts };
  }
  const d = t.days ?? prefs;
  const easy1 = makeWorkout(addDays(t.start, offsetOf(d.easy1)), "Rodagem leve", t.easy1);
  const easy2 = makeWorkout(addDays(t.start, offsetOf(d.easy2)), "Leve + strides", t.easy2);
  const long = makeWorkout(addDays(t.start, offsetOf(d.long)), t.long >= 15 ? "Longo 15 km" : "Longo", t.long);
  const easies = [easy1, easy2];
  if (t.interval) {
    const eve = (x: Workout) => (weekdayOf(x.date) + 1) % 7 === d.long;
    const i = eve(easy1) && !eve(easy2) ? 1 : 0;
    // A outra rodagem fica só leve (sem strides) na semana do intervalado.
    easies[i] = { ...makeWorkout(easies[i].date, "Intervalado Z3", easies[i].km), structure: t.interval };
    const o = 1 - i;
    easies[o] = makeWorkout(easies[o].date, "Rodagem leve", easies[o].km);
  }
  const workouts = [...easies, long].sort((a, b) => a.date.localeCompare(b.date));
  return { start: t.start, label: t.label, deload: t.deload, workouts };
}

const TEMPLATE: WeekTemplate[] = [
  // Semana 1 excepcional: quarta, quinta e sábado.
  { start: "2026-11-16", label: "Semana 1: retomada", easy1: 4.5, easy2: 5, long: 6, days: { easy1: 3, easy2: 4, long: 6 } },
  // Semana 2 repetida com 4 treinos (seg, qua, sex, sáb): na semana 1 só saíram 2 corridas.
  {
    start: "2026-11-23", label: "Semana 2: 4 treinos", easy1: 6, easy2: 6, long: 7.5,
    custom: [
      { weekday: 1, type: "Rodagem leve", km: 4, structure: "4 km contínuos em Z2" },
      { weekday: 3, type: "Rodagem leve", km: 5 },
      { weekday: 5, type: "Leve + strides", km: 4, structure: "3,5 km em Z2 + 4×20 s strides soltos com 1 min de caminhada entre eles" },
      { weekday: 6, type: "Longo", km: 7 },
    ],
  },
  // Semana 3 como foi feita: o treino de terça saiu na segunda (30/11); o de quinta foi
  // interrompido (4 km) e refeito na sexta (04/12); longo mantido no sábado.
  {
    start: "2026-11-30", label: "Semana 3", easy1: 6.5, easy2: 6.5, long: 8.5,
    custom: [
      { weekday: 1, type: "Rodagem leve", km: 6.5 },
      { weekday: 5, type: "Leve + strides", km: 6.5, structure: "Treino de quinta refeito na sexta (na quinta parou em 4 km). 1 km aquecimento, 5 km Z2, 4×20 s strides soltos, 0,5 km solto" },
      { weekday: 6, type: "Longo", km: 8.5 }, // longo 7 → 8,5 (+21%). Não foi feito (sem corrida no sáb 05/12).
    ],
  },
  // Semana 4 (alívio) como foi feita: qua sem corrida (o intervalado não saiu), qui 10/12
  // 6,5 km na rua em São Paulo (não foi na esteira), sex 11/12 7 km no Rio. O longo de
  // 8,5 km do sábado não saiu (2º longo perdido seguido). Total 13,5 km.
  {
    start: "2026-12-07", label: "Semana 4: alívio", easy1: 5, easy2: 5, long: 8.5, deload: true,
    custom: [
      { weekday: 3, type: "Intervalado Z3", km: 5 },
      { weekday: 4, type: "Rodagem leve", km: 6.5, structure: "Feito na rua (São Paulo), não na esteira. Saiu em Z3 baixa (FC 145–151)" },
      { weekday: 5, type: "Rodagem leve", km: 7, structure: "Feito no Rio. Saiu progressivo: terminou em Z3 (FC 150–159)" },
      { weekday: 6, type: "Longo", km: 8.5 },
    ],
  },
  // A partir da semana 5 (replanejado em 14/12): a semana 4 fechou com 13,5 km e o maior
  // treino recente foi 7 km, então o longo recomeça em 8 km e sobe ≤20% por semana normal.
  // Volume semanal sobe ~15–20% (ACWR ≈1,35 em 14/12). 1 intervalado por semana, longe do longo.
  // Primeiro 15 km adiado de 09/01 para 30/01/2027.
  {
    start: "2026-12-14", label: "Semana 5: retomada do longo", easy1: 5, easy2: 3, long: 8,
    interval: "10 min aquecimento em Z2 (FC até 145), 3×4 min em Z3 (FC 146–159) com 2 min de trote entre os tiros, 5 min desaquecimento. ~30 min no total",
  },
  {
    start: "2026-12-21", label: "Semana 6", easy1: 5, easy2: 4.5, long: 9.5,
    interval: "10 min aquecimento em Z2, 4×4 min em Z3 (FC 146–159) com 2 min de trote, 5 min desaquecimento. Só se a FC dos tiros da semana 5 ficou até 159; senão repita 3×4",
  },
  { start: "2026-12-28", label: "Semana 7: alívio", easy1: 4.5, easy2: 4, long: 8, deload: true },
  {
    start: "2027-01-04", label: "Semana 8", easy1: 5, easy2: 5, long: 11,
    interval: "10 min aquecimento em Z2, 4×5 min em Z3 (FC 146–159) com 2 min de trote, 5 min desaquecimento",
  },
  {
    start: "2027-01-11", label: "Semana 9", easy1: 5.5, easy2: 5.5, long: 12.5,
    interval: "10 min aquecimento em Z2, 2×10 min em Z3 (FC 146–159) com 3 min de trote, 5 min desaquecimento",
  },
  { start: "2027-01-18", label: "Semana 10: alívio", easy1: 4.5, easy2: 4.5, long: 9, deload: true },
  { start: "2027-01-25", label: "Semana 11: primeiro 15 km", easy1: 4, easy2: 4, long: 15 },
];

/** Planilha com os dias escolhidos pelo atleta (sem as personalizações por treino). */
export function buildPlan(prefs: TrainingDays = DEFAULT_DAYS): PlanWeek[] {
  const p = validDays(prefs) ? prefs : DEFAULT_DAYS;
  return TEMPLATE.map((t) => buildWeek(t, p));
}

/** Aplica as personalizações por treino (mudar km, mover dia, pular). */
export function applyOverrides(plan: PlanWeek[], overrides: WorkoutOverride[]): PlanWeek[] {
  const byDate = new Map(overrides.map((o) => [o.plannedDate, o]));
  return plan.map((w) => {
    const end = addDays(w.start, 6);
    const workouts = w.workouts
      .map((x) => {
        const o = byDate.get(x.plannedDate);
        if (!o) return x;
        const km = o.km && o.km > 0 ? Math.round(o.km * 2) / 2 : x.km;
        const date = o.date && o.date >= w.start && o.date <= end ? o.date : x.date;
        // Mantém a estrutura escrita na planilha se o km não mudou (só mudou o dia) ou se é intervalado.
        const keep = km === x.km || x.type === "Intervalado Z3";
        const structure = keep ? x.structure : structureFor(x.type, km);
        return { ...x, km, date, structure, skipped: Boolean(o.skipped) };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
    return { ...w, workouts };
  });
}

/** Planilha padrão (dias padrão, sem personalizações). */
export const PLAN: PlanWeek[] = buildPlan();

export function weekFor(dateIso: string, plan: PlanWeek[] = PLAN): PlanWeek | null {
  const d = dateIso.slice(0, 10);
  return (
    plan.find((w) => {
      const end = new Date(`${w.start}T12:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 6);
      return d >= w.start && d <= end.toISOString().slice(0, 10);
    }) ?? null
  );
}

export function workoutOn(dateIso: string, plan: PlanWeek[] = PLAN): Workout | null {
  const d = dateIso.slice(0, 10);
  return weekFor(d, plan)?.workouts.find((w) => w.date === d && !w.skipped) ?? null;
}

/** Próximo treino a partir de uma data (inclusive), ignorando os pulados. */
export function nextWorkout(fromIso: string, plan: PlanWeek[] = PLAN): Workout | null {
  const d = fromIso.slice(0, 10);
  return plan.flatMap((w) => w.workouts).find((w) => w.date >= d && !w.skipped) ?? null;
}

/** Data de hoje no fuso do atleta (Rio de Janeiro). */
export function todayLocal(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

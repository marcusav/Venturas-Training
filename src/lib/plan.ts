/**
 * Plano de treino atual. Fica em código para ser fácil de revisar e versionar:
 * o treinador (Claude) atualiza este arquivo quando ajusta a planilha.
 */

export const ATHLETE_GOAL =
  "21 km em menos de 2 horas (média abaixo de 5:41/km), com 5 corridas por semana de pelo menos 5 km. Data de referência: sábado 29/05/2027 (21K da Maratona do Rio).";

export const TARGET = {
  z2HrMax: 145,
  z2HrMin: 130,
  /** Z3 (tiros do intervalado), zonas do Strava. */
  z3HrMin: 146,
  z3HrMax: 159,
  /**
   * Ritmo de 21 km (s/km). O limite para 2h é 5:41/km; a faixa fica abaixo porque o GPS costuma
   * medir a mais: na meia de 06/06/2026 o Strava marcou 21,7 km.
   */
  racePaceMin: 330,
  racePaceMax: 340,
  note: "Nos treinos leves quem manda é a FC (até 145), não o pace. O pace só vale nos blocos de ritmo de 21 km: 5:30–5:40/km.",
};

export type WorkoutType = "Rodagem leve" | "Leve + strides" | "Intervalado Z3" | "Longo" | "Longo 15 km" | "Recuperação" | "Ritmo de 21 km" | "Longo com ritmo" | "Teste 10 km" | "Prova 21 km";

/** Trecho do treino com pace-alvo: quantos km e o pace máximo (s/km). */
export interface PaceGoal {
  km: number;
  maxSecPerKm: number;
}

export interface Workout {
  date: string; // YYYY-MM-DD (horário local)
  type: WorkoutType;
  km: number;
  structure: string;
  target: string;
  /** Só nos treinos com trecho em ritmo (ritmo de 21 km, teste e prova). */
  paceGoal?: PaceGoal;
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
  /** Dias de treino da semana; ausente nas semanas de dias fixos (histórico e prova). */
  days?: number[];
  workouts: Workout[];
}

/** Dia da semana (0 = domingo … 6 = sábado) de cada treino. */
export interface TrainingDays {
  quality: number;
  easy1: number;
  easy2: number;
  long: number;
  recovery: number;
}

/** Dias em que o atleta treina, quando não escolhe outros para a semana: seg, qua, qui, sex e sáb. */
export const DEFAULT_DAYS: number[] = [1, 3, 4, 5, 6];
export const RUNS_PER_WEEK = 5;

/** Escolha dos dias por semana: segunda-feira (YYYY-MM-DD) → 5 dias. */
export type WeekDays = Record<string, number[]>;

/** Dias das 3 corridas do plano antigo (semanas até 21/12/2026). */
export interface LegacyDays {
  easy1: number;
  easy2: number;
  long: number;
}

export const LEGACY_DAYS: LegacyDays = { easy1: 2, easy2: 4, long: 6 };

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
  if (type === "Ritmo de 21 km") return `Blocos a 5:30–5:40/km (FC até 174); aquecimento, trote e final em Z2 (até ${TARGET.z2HrMax})`;
  if (type === "Longo com ritmo") return `${Z2}; trecho final a 5:30–5:40/km (FC até 174)`;
  if (type === "Teste 10 km") return "10 km em até 54:20 (5:26/km), ritmo constante";
  if (type === "Prova 21 km") return "Menos de 2 horas: 5:30–5:40/km no relógio";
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

const distinctDays = (all: number[]) =>
  all.every((x) => Number.isInteger(x) && x >= 0 && x <= 6) && new Set(all).size === all.length;

export const validDays = (days: number[]) => days.length === RUNS_PER_WEEK && distinctDays(days);

/** Ordena os dias de segunda a domingo. */
export const sortDays = (days: number[]) => [...days].sort((a, b) => offsetOf(a) - offsetOf(b));

/**
 * Distribui os treinos nos 5 dias escolhidos:
 * - longo no sábado (senão domingo, senão o último dia);
 * - recuperação no dia seguinte ao longo ou, se não houver, na véspera;
 * - qualidade longe do longo, de preferência terça ou quarta;
 * - rodagens leves nos outros dois.
 */
export function assignDays(chosen: number[]): TrainingDays {
  const days = sortDays(chosen);
  const long = [6, 0].find((d) => days.includes(d)) ?? days[days.length - 1];
  let rest = days.filter((d) => d !== long);
  const after = rest.find((d) => offsetOf(d) === offsetOf(long) + 1);
  const eve = rest.find((d) => offsetOf(d) === offsetOf(long) - 1);
  const recovery = after ?? eve ?? rest[rest.length - 1];
  rest = rest.filter((d) => d !== recovery);
  const near = (d: number) => Math.abs(offsetOf(d) - offsetOf(long)) === 1;
  const quality = [2, 3, 4, 1, 5, 6, 0].find((d) => rest.includes(d) && !near(d)) ?? rest[0];
  const [easy1, easy2] = rest.filter((d) => d !== quality);
  return { quality, easy1, easy2, long, recovery };
}

export const validLegacyDays = (d: LegacyDays) => distinctDays([d.easy1, d.easy2, d.long]);

/** Treino com estrutura própria (blocos): mudar o km não reescreve a estrutura. */
const hasBlocks = (type: WorkoutType) => type === "Intervalado Z3" || ["Ritmo de 21 km", "Longo com ritmo", "Teste 10 km", "Prova 21 km"].includes(type);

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
    case "Recuperação":
      return "Trote bem solto, o mais leve da semana. Se as pernas estiverem pesadas, troque por caminhada";
    case "Ritmo de 21 km":
      return "Aquecimento em Z2, blocos a 5:30–5:40/km, final solto";
    case "Longo com ritmo":
      return "Começo em Z2, trecho final a 5:30–5:40/km";
    case "Teste 10 km":
      return "2 km de aquecimento, 10 km no melhor ritmo constante, 1 km solto";
    case "Prova 21 km":
      return "Primeiros 3 km a 5:40, depois 5:30–5:40/km. Só acelere no fim";
    case "Longo":
      return "Tudo em Z2. Caminhe 30 s se a FC passar de 145. Saia cedo por causa do calor";
  }
}

/** Semana do ciclo de 21 km: 5 corridas nos dias escolhidos no app. */
interface CycleWeek {
  start: string;
  label: string;
  deload?: boolean;
  /** km de cada treino: qualidade, leve 1, leve 2, longo, recuperação. */
  km: [number, number, number, number, number];
  /** Treino de qualidade; sem isto, é rodagem leve. */
  quality?: { type: "Intervalado Z3" | "Ritmo de 21 km"; structure: string; paceKm?: number };
  /** Km finais do longo em ritmo de 21 km. */
  longPaceKm?: number;
  /** Troca o longo pelo teste de 10 km. */
  test?: boolean;
  /** Strides na 2ª rodagem leve. */
  strides?: boolean;
}

interface WeekTemplate {
  start: string;
  label: string;
  easy1: number;
  easy2: number;
  long: number;
  deload?: boolean;
  /** Dias fixos só desta semana (sobrepõe a preferência). */
  days?: LegacyDays;
  /**
   * Estrutura do intervalado da semana. Se definida, uma das rodagens vira "Intervalado Z3"
   * (a 1ª; a 2ª se a 1ª cair na véspera do longo), mantendo os dias escolhidos no app.
   */
  interval?: string;
  /** Treinos fixos só desta semana (substitui easy1/easy2/long e os dias). */
  custom?: { weekday: number; type: WorkoutType; km: number; structure?: string; paceGoal?: PaceGoal }[];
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

function buildWeek(t: WeekTemplate, prefs: LegacyDays): PlanWeek {
  if (t.custom) {
    const workouts = t.custom
      .map((c) => {
        const w = makeWorkout(addDays(t.start, offsetOf(c.weekday)), c.type, c.km);
        return { ...w, structure: c.structure ?? w.structure, ...(c.paceGoal && { paceGoal: c.paceGoal }) };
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

function buildCycleWeek(t: CycleWeek, chosen: number[]): PlanWeek {
  const d = assignDays(chosen);
  const on = (weekday: number) => addDays(t.start, offsetOf(weekday));
  const [q, e1, e2, l, r] = t.km;
  const race = (km: number): PaceGoal => ({ km, maxSecPerKm: TARGET.racePaceMax });

  let quality = makeWorkout(on(d.quality), t.quality?.type ?? "Rodagem leve", q);
  if (t.quality) quality = { ...quality, structure: t.quality.structure };
  if (t.quality?.paceKm) quality.paceGoal = race(t.quality.paceKm);

  let long = makeWorkout(on(d.long), l === 15 ? "Longo 15 km" : "Longo", l);
  if (t.test) long = { ...makeWorkout(long.date, "Teste 10 km", l), paceGoal: { km: 10, maxSecPerKm: 326 } };
  if (t.longPaceKm) {
    long = {
      ...makeWorkout(long.date, "Longo com ritmo", l),
      structure: `${br(l - t.longPaceKm)} km em Z2, depois ${br(t.longPaceKm)} km a 5:30–5:40/km. Se a FC já estiver acima de 159 antes do trecho final, termine em Z2`,
      paceGoal: race(t.longPaceKm),
    };
  }

  const workouts = [
    quality,
    makeWorkout(on(d.easy1), "Rodagem leve", e1),
    makeWorkout(on(d.easy2), t.strides ? "Leve + strides" : "Rodagem leve", e2),
    long,
    makeWorkout(on(d.recovery), "Recuperação", r),
  ].sort((a, b) => a.date.localeCompare(b.date));
  return { start: t.start, label: t.label, deload: t.deload, days: sortDays(chosen), workouts };
}

/** Planilha antiga (objetivo de saúde, 3 corridas por semana), mantida como histórico. */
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
  // Nas semanas de 14/12 e 21/12 não há corridas no Strava (última: 11/12, 7 km).
];

const z3 = (blocks: string, rest: string) => ({
  type: "Intervalado Z3" as const,
  structure: `10 min aquecimento em Z2 (FC até 145), ${blocks} em Z3 (FC 146–159) com ${rest} de trote, 5 min solto`,
});

const ritmo = (paceKm: number, warmupKm: number, blocks: string, rest?: string) => ({
  type: "Ritmo de 21 km" as const,
  structure: `${br(warmupKm)} km aquecimento em Z2, ${blocks} a 5:30–5:40/km${rest ? ` com ${rest} de trote entre os blocos` : ""}, final solto`,
  paceKm,
});

/**
 * Ciclo de 21 km sub-2h (criado em 27/12/2026): 22 semanas, 5 corridas por semana.
 * - Nenhuma corrida menor que 5 km e 5 corridas já na semana 1: escolha do atleta, que vem de
 *   16 dias sem correr. Para compensar o salto, as semanas 1 a 4 são só Z2 e ficam entre 25 e 28 km.
 * - Depois da semana 1, o volume nunca sobe mais de 15% de uma semana para a outra, nem depois de alívio.
 * - Um treino de qualidade por semana, longe do longo: Z3 a partir da semana 5, ritmo de 21 km
 *   a partir da 13. Semanas de alívio não têm treino de qualidade.
 * - Pico de 44 km (o ciclo da meia de 2026 chegou a ~41 km).
 */
const CYCLE: CycleWeek[] = [
  // Base: tudo em Z2.
  { start: "2026-12-28", label: "21 km · Semana 1: retomada", km: [5, 5, 5, 5, 5] },
  { start: "2027-01-04", label: "21 km · Semana 2: base", km: [5, 5, 5, 6, 5] },
  { start: "2027-01-11", label: "21 km · Semana 3: base", km: [5, 5, 5, 8, 5], strides: true },
  { start: "2027-01-18", label: "21 km · Semana 4: alívio", km: [5, 5, 5, 6, 5], deload: true },
  // Z3: blocos cada vez mais longos.
  { start: "2027-01-25", label: "21 km · Semana 5: primeiro intervalado", km: [5.5, 5, 5, 9, 5], quality: z3("3×4 min", "2 min") },
  { start: "2027-02-01", label: "21 km · Semana 6", km: [6, 5, 5, 11, 5], quality: z3("4×4 min", "2 min") },
  { start: "2027-02-08", label: "21 km · Semana 7", km: [6, 5.5, 5.5, 13, 5], quality: z3("4×5 min", "2 min") },
  { start: "2027-02-15", label: "21 km · Semana 8: alívio", km: [5, 5, 5, 10, 5], deload: true, strides: true },
  { start: "2027-02-22", label: "21 km · Semana 9", km: [6, 5, 5, 13, 5], quality: z3("2×10 min", "3 min") },
  { start: "2027-03-01", label: "21 km · Semana 10: primeiro 15 km", km: [7, 5, 5, 15, 5], quality: z3("3×10 min", "3 min") },
  { start: "2027-03-08", label: "21 km · Semana 11", km: [7, 5.5, 5.5, 15, 5], quality: z3("2×15 min", "3 min") },
  { start: "2027-03-15", label: "21 km · Semana 12: alívio", km: [5, 5, 5, 13, 5], deload: true, strides: true },
  // Ritmo de 21 km.
  { start: "2027-03-22", label: "21 km · Semana 13: ritmo de prova", km: [7, 5, 5, 15.5, 5], quality: ritmo(4.5, 1.5, "3×1,5 km", "2 min") },
  { start: "2027-03-29", label: "21 km · Semana 14", km: [8.5, 5, 5, 17, 5], quality: ritmo(6, 1.5, "3×2 km", "2 min"), longPaceKm: 3 },
  { start: "2027-04-05", label: "21 km · Semana 15", km: [9, 5, 5, 19, 5], quality: ritmo(6, 2, "2×3 km", "3 min") },
  { start: "2027-04-12", label: "21 km · Semana 16: alívio e teste de 10 km", km: [6, 6, 6, 13, 5], deload: true, test: true },
  { start: "2027-04-19", label: "21 km · Semana 17", km: [10, 5, 5, 16, 5], quality: ritmo(7, 2, "2×3,5 km", "3 min"), longPaceKm: 4 },
  { start: "2027-04-26", label: "21 km · Semana 18: pico", km: [10, 5, 5, 19, 5], quality: ritmo(8, 1.5, "2×4 km", "3 min") },
  { start: "2027-05-03", label: "21 km · Semana 19", km: [10, 5, 5, 17, 5], quality: ritmo(7, 2, "7 km contínuos") },
  // Polimento.
  { start: "2027-05-10", label: "21 km · Semana 20: polimento", km: [9, 5, 5, 12, 5], quality: ritmo(6, 2, "3×2 km", "2 min") },
  { start: "2027-05-17", label: "21 km · Semana 21: polimento", km: [7, 5, 5, 8, 5], quality: ritmo(4, 2, "2×2 km", "2 min") },
];

/** Semana da prova: dias fixos, porque a data é da prova. */
const RACE_WEEK: WeekTemplate = {
  start: "2027-05-24", label: "21 km · Semana 22: prova", easy1: 0, easy2: 0, long: 0,
  custom: [
    { weekday: 1, type: "Rodagem leve", km: 5 },
    { weekday: 3, type: "Ritmo de 21 km", km: 5, structure: ritmo(3, 1, "3×1 km", "2 min").structure, paceGoal: { km: 3, maxSecPerKm: TARGET.racePaceMax } },
    { weekday: 6, type: "Prova 21 km", km: 21.1, paceGoal: { km: 21, maxSecPerKm: TARGET.racePaceMax } },
  ],
};

/** Planilha com os dias escolhidos pelo atleta (sem as personalizações por treino). */
export function buildPlan(
  days: number[] = DEFAULT_DAYS,
  weekDays: WeekDays = {},
  legacy: LegacyDays = LEGACY_DAYS,
): PlanWeek[] {
  const base = validDays(days) ? days : DEFAULT_DAYS;
  const old = validLegacyDays(legacy) ? legacy : LEGACY_DAYS;
  const of = (start: string) => (weekDays[start] && validDays(weekDays[start]) ? weekDays[start] : base);
  return [
    ...TEMPLATE.map((t) => buildWeek(t, old)),
    ...CYCLE.map((t) => buildCycleWeek(t, of(t.start))),
    buildWeek(RACE_WEEK, old),
  ];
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
        // Mantém a estrutura escrita na planilha se o km não mudou (só mudou o dia) ou se o treino tem blocos.
        const keep = km === x.km || hasBlocks(x.type);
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

import type { ActivityAnalysis } from "./index";
import type { LoadResult } from "./load";
import { round } from "./format";

/** Treino planejado, no formato mínimo usado pelas regras. */
export interface PlannedLite {
  date: string;
  type: string;
  km: number;
  structure?: string;
  /** Trecho com pace-alvo: km e pace máximo (s/km). */
  paceGoal?: { km: number; maxSecPerKm: number };
}

export interface VerdictInput {
  analysis: ActivityAnalysis;
  load: LoadResult;
  planned: PlannedLite | null;
  next: PlannedLite | null;
  /** Quantos dos 2 treinos anteriores já ficaram acima da zona-alvo. */
  previousMisses: number;
}

const pct = (n: number) => `${Math.round(n)}%`;
const br = (n: number, d = 1) => round(n, d).toLocaleString("pt-BR");
const kmBR = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** Fração do tempo com FC acima da Z2 (Z3 ou mais), em %. Null se não houver FC. */
export function aboveZ2Pct(a: ActivityAnalysis): number | null {
  const total = a.timeInZonesS.reduce((s, v) => s + v, 0);
  if (!total) return null;
  return (a.timeInZonesS.slice(2).reduce((s, v) => s + v, 0) / total) * 100;
}

/** Treino planejado é um intervalado (tiros em Z3)? */
export function isInterval(p: PlannedLite | null): boolean {
  return Boolean(p && p.type.startsWith("Intervalado"));
}

/** Treino em que sair da Z2 é o esperado (não conta como erro de zona). */
export function isQuality(p: PlannedLite | null): boolean {
  return Boolean(p && (isInterval(p) || p.paceGoal));
}

/** Menor corrida que faz sentido para o atleta (km). */
const MIN_RUN_KM = 5;

/** Folga no pace por km: os blocos não começam junto com os parciais de 1 km. */
const PACE_SLACK_S = 5;

/** Veredito dos treinos com pace-alvo, pelos parciais de 1 km. */
function paceVerdict(a: ActivityAnalysis, type: string, goal: { km: number; maxSecPerKm: number }): string {
  const pace = `${Math.floor(goal.maxSecPerKm / 60)}:${String(goal.maxSecPerKm % 60).padStart(2, "0")}/km`;
  if (type.startsWith("Prova") && a.distanceM >= 21_000) {
    const min = Math.floor(a.movingTimeS / 60);
    const t = `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
    return a.movingTimeS < 7200
      ? `Objetivo atingido: 21 km em ${t} no relógio. Confira o tempo oficial.`
      : `Objetivo não atingido desta vez: 21 km em ${t} no relógio.`;
  }
  if (!a.splits) return "Sem parciais por km, não dá para confirmar o trecho em ritmo.";
  const hit = a.splits.splits.filter((x) => x.paceSecPerKm <= goal.maxSecPerKm + PACE_SLACK_S).length;
  const text = `${hit} km no ritmo de até ${pace}, de ${kmBR(goal.km)} km planejados`;
  // Bloco desalinhado do parcial "perde" até 1 km nas pontas, por isso 60%.
  if (hit >= goal.km * 0.6) return `Estímulo atingido: ${text}.`;
  return hit > 0 ? `Estímulo parcialmente atingido: ${text}.` : `Estímulo não atingido: ${text}.`;
}

/** O treino ficou acima da zona-alvo (mais da metade do tempo acima da Z2)? */
export function missedTarget(a: ActivityAnalysis | null): boolean {
  const hi = a ? aboveZ2Pct(a) : null;
  return hi !== null && hi > 50;
}

/**
 * Feedback pós-treino por regras (sem IA), seguindo o protocolo do projeto:
 * veredito objetivo, análise (zona, deriva, splits, carga) e ajuste do próximo treino.
 */
export function ruleBasedFeedback(i: VerdictInput): string {
  const a = i.analysis;
  const hi = aboveZ2Pct(a);
  const km = a.distanceM / 1000;
  const bullets: string[] = [];

  // 1. Veredito: rodagens e longos em Z2; intervalado com tiros em Z3 (146–159), sem Z4.
  const interval = isInterval(i.planned);
  const total = a.timeInZonesS.reduce((s, v) => s + v, 0);
  const z4plus = total ? (a.timeInZonesS.slice(3).reduce((s, v) => s + v, 0) / total) * 100 : null;
  const goal = i.planned?.paceGoal;
  const quality = isQuality(i.planned);
  let verdict: string;
  if (goal) {
    verdict = paceVerdict(a, i.planned!.type, goal);
  } else if (interval) {
    if (hi === null || z4plus === null) {
      verdict = "Sem frequência cardíaca, não dá para confirmar se os tiros ficaram em Z3.";
    } else if (z4plus > 15) {
      verdict = `Estímulo passou do ponto: ${pct(z4plus)} do tempo em Z4 ou acima. Os tiros eram para Z3 (FC até 159).`;
    } else if (hi < 15) {
      verdict = `Estímulo abaixo do esperado: só ${pct(hi)} do tempo em Z3. Os tiros ficaram leves demais.`;
    } else {
      verdict = `Estímulo atingido: intervalado com ${pct(hi)} do tempo em Z3, como planejado.`;
    }
  } else if (hi === null) {
    verdict = "Sem frequência cardíaca, não dá para confirmar se o estímulo Z2 foi atingido.";
  } else if (hi <= 20) {
    verdict = "Estímulo atingido: treino aeróbico em Z2, como planejado.";
  } else if (hi <= 50) {
    verdict = `Estímulo parcialmente atingido: ${pct(hi)} do tempo passou da Z2.`;
  } else {
    verdict = `Estímulo não atingido: ${pct(hi)} do tempo acima da Z2, foi um treino moderado, não leve.`;
  }
  if (i.planned && km < i.planned.km * 0.8) {
    verdict += ` Volume abaixo do planejado (${kmBR(km)} de ${kmBR(i.planned.km)} km).`;
  }

  // 2. Zona
  if (a.avgHr) {
    bullets.push(
      `FC média ${Math.round(a.avgHr)} bpm (Z${a.avgHrZone}).` +
        (!quality && hi !== null && hi > 20 ? " Para ficar em Z2, diminua o ritmo ou caminhe 30 s quando passar de 145." : ""),
    );
  }

  // 3. Deriva (e 4. splits) só valem para treino contínuo; no intervalado a FC sobe de propósito.
  const d = quality ? null : a.drift;
  if (interval) {
    bullets.push("Intervalado: deriva e splits não se aplicam. Na esteira, vale a FC, não o pace do relógio.");
  } else if (goal) {
    bullets.push("Treino com trecho em ritmo: a FC sobe de propósito, então a deriva não se aplica.");
  } else if (d) {
    if (d.hrDriftFlag) {
      bullets.push(
        `Deriva: FC subiu ${pct(d.hrChangePct)} com o mesmo pace. Sinal de fadiga acumulada ou desidratação.`,
      );
    } else if (d.decouplingFlag) {
      bullets.push(
        `Desacoplamento de ${br(d.decouplingPct)}% (FC ${d.hrChangePct >= 0 ? "+" : ""}${br(d.hrChangePct)}%, pace ${br(d.paceChangePct)}% mais lento no fim). A base aeróbica ainda é curta para essa duração; calor também pesa.`,
      );
    } else {
      bullets.push(`Deriva controlada (desacoplamento ${br(d.decouplingPct)}%): boa eficiência aeróbica.`);
    }
  }

  // 4. Splits
  const s = quality ? null : a.splits;
  if (s) {
    if (s.fastStart) bullets.push("Saída forte demais: o início foi mais rápido e o ritmo caiu no fim.");
    else if (s.pattern === "positivo") bullets.push(`Splits positivos: 2ª metade ${br(s.halfDiffPct)}% mais lenta.`);
    else if (s.pattern === "negativo") bullets.push("Splits negativos: terminou mais forte, ótimo controle.");
    else bullets.push("Ritmo constante do início ao fim.");
  }
  if (a.hilly) bullets.push(`Percurso com ${Math.round(a.elevGainM)} m de subida: compare pelo pace ajustado (GAP).`);

  // 5. Carga
  const l = i.load;
  if (l.acwr !== null) {
    const status = {
      destreino: "abaixo do seu normal, suba aos poucos",
      ideal: "carga equilibrada",
      atenção: "carga subindo rápido",
      risco: "salto de carga alto, risco de lesão",
    }[l.status!];
    bullets.push(`ACWR ${br(l.acwr, 2)}: ${status}.`);
  }
  if (l.weeklyJumpFlag) bullets.push(`Volume semanal +${pct(l.weekOverWeekPct ?? 0)} vs a semana anterior (limite: 15%).`);

  // 6. Próximo treino (ajuste dinâmico)
  const fatigue = Boolean(d && (d.hrDriftFlag || d.decouplingPct > 10));
  const loadRisk = l.status === "risco" || l.weeklyJumpFlag;
  const twoMisses = !quality && missedTarget(a) && i.previousMisses >= 1;
  let nextText: string;
  if (!i.next) {
    nextText = "Sem próximo treino no plano. Peça a próxima planilha ao treinador.";
  } else {
    const base = `${i.next.type}, ${kmBR(i.next.km)} km`;
    if (loadRisk || fatigue || twoMisses) {
      // Piso de MIN_RUN_KM, mas nunca acima do que já estava planejado.
      const reduced = Math.min(i.next.km, Math.max(MIN_RUN_KM, Math.round(i.next.km * 0.8 * 2) / 2));
      const why = loadRisk ? "carga alta" : twoMisses ? "dois treinos seguidos acima da zona" : "sinais de fadiga";
      nextText = reduced === i.next.km && !isQuality(i.next)
        ? `${base}: já é curto. Faça bem leve por causa de ${why}, tudo em Z2 (FC ≤145), ou descanse se as pernas estiverem pesadas.`
        : isQuality(i.next)
        ? `${base} → troque por rodagem leve de ${kmBR(reduced)} km por causa de ${why}. Tudo em Z2 (FC ≤145), sem tiros nem ritmo forte.`
        : `${base} → reduza para ${kmBR(reduced)} km por causa de ${why}. Tudo em Z2 (FC ≤145), sem pressa.`;
    } else {
      nextText = `${base}, como planejado. ${i.next.structure ?? ""}`.trim();
    }
  }

  return [
    `Veredito: ${verdict}`,
    "",
    "Análise:",
    ...bullets.map((b) => `• ${b}`),
    "",
    "Próximo treino:",
    nextText,
  ].join("\n");
}

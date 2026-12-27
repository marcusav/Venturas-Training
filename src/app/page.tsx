import Link from "next/link";
import { computeLoad } from "@/lib/analysis";
import { verdictOf } from "@/lib/coach";
import { getAthlete, listActivities } from "@/lib/db";
import { myPlan } from "@/lib/my-plan";
import { RUN_TYPES, toSummary } from "@/lib/pipeline";
import { nextWorkout, todayLocal, weekFor } from "@/lib/plan";
import { requireAthleteId } from "@/lib/session";
import { dateBR, Icon, km, LoadCard, Notice, RunItem, RunMetrics, SectionTitle, SyncButton, WeekStrip, type DayState } from "@/components/ui";
import { Big, WorkoutFace } from "@/components/hero";
import { toggleSkip } from "./actions";

export const dynamic = "force-dynamic";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ sync?: string; erro?: string }>;
}) {
  const athleteId = await requireAthleteId();
  const { sync, erro } = await searchParams;
  const [all, athlete, { plan }] = await Promise.all([
    listActivities(athleteId, 56),
    getAthlete(athleteId),
    myPlan(athleteId),
  ]);
  const runs = all.filter((r) => RUN_TYPES.has(r.sport_type));
  const load = computeLoad(all.map(toSummary));
  const today = todayLocal();
  const week = weekFor(today, plan);
  const runByDate = new Map(runs.map((r) => [(r.start_date_local ?? "").slice(0, 10), r]));
  const todayRun = runByDate.get(today);
  const next = nextWorkout(today, plan);
  const isToday = next?.date === today;

  const states: Record<string, DayState> = {};
  if (week) {
    for (const r of runs) {
      const d = (r.start_date_local ?? "").slice(0, 10);
      if (d >= week.start) states[d] = "extra";
    }
    for (const w of week.workouts) {
      states[w.date] = runByDate.has(w.date) ? "feito" : w.skipped ? "pulado" : w.date < today ? "perdido" : "planejado";
    }
  }
  const weekDone = week?.workouts.filter((w) => runByDate.has(w.date)).length ?? 0;
  const weekKmDone = week
    ? runs.filter((r) => (r.start_date_local ?? "") >= week.start).reduce((s, r) => s + r.distance_m / 1000, 0)
    : 0;
  const weekKmPlan = week?.workouts.filter((w) => !w.skipped).reduce((s, w) => s + w.km, 0) ?? 0;

  return (
    <main className="app">
      <header className="top">
        <div>
          <div className="small muted">{greeting()}{athlete?.firstname ? `, ${athlete.firstname}` : ""}</div>
          <h1>Hoje</h1>
        </div>
        <SyncButton />
      </header>

      {sync && <Notice>Sincronizado: {sync} atividades importadas.</Notice>}
      {erro && <Notice tone="warn">Não foi possível sincronizar com o Strava agora. Tente de novo em alguns minutos.</Notice>}

      {todayRun ? (
        <section className="hero done">
          <div className="eyebrow"><Icon name="check" size={16} /> Treino de hoje feito</div>
          <Big value={todayRun.distance_m / 1000} />
          <RunMetrics run={todayRun} />
          {verdictOf(todayRun.feedback) && <p className="sub">{verdictOf(todayRun.feedback)}</p>}
          <div className="actions">
            <Link className="btn light" href={`/corridas/${todayRun.id}`}><Icon name="runs" size={18} /> Ver análise</Link>
          </div>
        </section>
      ) : next ? (
        <section className="hero">
          <div className="eyebrow">{isToday ? "Treino de hoje" : `Próximo treino · ${dateBR(next.date)}`}</div>
          <WorkoutFace w={next} />
          <div className="actions">
            <Link className="btn light" href={`/treino/${next.plannedDate}`}>
              <Icon name="edit" size={18} /> Ajustar
            </Link>
            <form action={toggleSkip}>
              <input type="hidden" name="plannedDate" value={next.plannedDate} />
              <input type="hidden" name="back" value="/" />
              <button className="btn outline" type="submit">
                <Icon name="skip" size={18} /> Pular
              </button>
            </form>
          </div>
        </section>
      ) : (
        <section className="hero">
          <div className="eyebrow">Planilha concluída</div>
          <div className="title">Peça ao treinador o próximo ciclo.</div>
        </section>
      )}

      {week && (
        <section className="card">
          <div className="row head">
            <SectionTitle icon="week">{week.label}</SectionTitle>
            <Link className="more" href="/plano">Ver plano</Link>
          </div>
          <WeekStrip start={week.start} today={today} states={states} workouts={week.workouts} />
          <div className="progress" aria-label="Progresso da semana">
            <i style={{ width: `${Math.min(100, (weekKmDone / Math.max(weekKmPlan, 1)) * 100)}%` }} />
          </div>
          <div className="row small muted">
            <span>{weekDone} de {week.workouts.filter((w) => !w.skipped).length} treinos</span>
            <span>{km(weekKmDone, 1)} de {km(weekKmPlan, 1)}</span>
          </div>
        </section>
      )}

      <LoadCard load={load} />

      <section className="card">
        <div className="row head">
          <SectionTitle icon="runs">Últimas corridas</SectionTitle>
          <Link className="more" href="/corridas">Ver todas</Link>
        </div>
        {runs.length === 0 ? (
          <p className="muted">Nenhuma corrida ainda. Toque em sincronizar para importar do Strava.</p>
        ) : (
          <ul className="list nav">
            {runs.slice(0, 3).map((r) => (
              <RunItem key={r.id} run={r} date={r.start_date_local ?? r.start_date.toISOString()} verdict={verdictOf(r.feedback)} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

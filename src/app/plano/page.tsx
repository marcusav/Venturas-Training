import Link from "next/link";
import { listActivities } from "@/lib/db";
import { myPlan } from "@/lib/my-plan";
import { RUN_TYPES } from "@/lib/pipeline";
import { addDays, ATHLETE_GOAL, sortDays, TARGET, todayLocal, WEEKDAYS, type PlanWeek } from "@/lib/plan";
import { requireAthleteId } from "@/lib/session";
import { DayChooser } from "@/components/DayChooser";
import { dateBR, Icon, km, Notice, SectionTitle, StateMark, WorkoutIcon, type DayState } from "@/components/ui";

import { saveWeekDays } from "../actions";

export const dynamic = "force-dynamic";

/** Semanas abertas a partir da atual; o resto do plano fica recolhido. */
const OPEN_WEEKS = 4;

export default async function Plano({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const athleteId = await requireAthleteId();
  const { ok, erro } = await searchParams;
  const [{ plan, days }, acts] = await Promise.all([myPlan(athleteId), listActivities(athleteId, 240)]);
  const runDates = new Set(acts.filter((r) => RUN_TYPES.has(r.sport_type)).map((r) => (r.start_date_local ?? "").slice(0, 10)));
  const today = todayLocal();
  const past = plan.filter((w) => addDays(w.start, 6) < today);
  const rest = plan.filter((w) => !past.includes(w));
  const week = (w: PlanWeek) => <Week key={w.start} w={w} today={today} runDates={runDates} />;
  const dayNames = sortDays(days).map((d) => WEEKDAYS[d].slice(0, 3).toLowerCase()).join(", ");

  return (
    <main className="app">
      <header className="top">
        <h1>Plano</h1>
      </header>
      {ok && <Notice>Dias da semana salvos.</Notice>}
      {erro && <Notice tone="warn">Escolha cinco dias da semana.</Notice>}
      <section className="card">
        <SectionTitle icon="goal">Objetivo</SectionTitle>
        <p>{ATHLETE_GOAL}</p>
        <p className="small muted">{TARGET.note}</p>
        <Link className="setting" href="/ajustes">
          <Icon name="plan" />
          <span>Dias padrão: <b>{dayNames}</b></span>
          <Icon name="chevron" />
        </Link>
      </section>

      <WeekGroup label={past.length === 1 ? "1 semana anterior" : `${past.length} semanas anteriores`} show={past.length > 0}>
        {past.map(week)}
      </WeekGroup>
      {rest.slice(0, OPEN_WEEKS).map(week)}
      <WeekGroup
        label={rest.length === OPEN_WEEKS + 1 ? "Mais 1 semana do plano" : `Mais ${rest.length - OPEN_WEEKS} semanas do plano`}
        show={rest.length > OPEN_WEEKS}
      >
        {rest.slice(OPEN_WEEKS).map(week)}
      </WeekGroup>
    </main>
  );
}

/** Semanas recolhidas, abertas com um toque. */
function WeekGroup({ label, show, children }: { label: string; show: boolean; children: React.ReactNode }) {
  if (!show) return null;
  return (
    <details className="weekgroup">
      <summary>
        <Icon name="week" />
        <span className="grow">{label}</span>
        <Icon name="chevron" size={18} />
      </summary>
      {children}
    </details>
  );
}

function Week({ w, today, runDates }: { w: PlanWeek; today: string; runDates: Set<string> }) {
  const active = w.workouts.filter((x) => !x.skipped);
  const total = active.reduce((s, x) => s + x.km, 0);
  const current = w.start <= today && today <= addDays(w.start, 6);
  return (
    <section className={`card week ${current ? "current" : ""}`}>
      {current && <div className="nowtag">Esta semana</div>}
      <div className="row head">
        <h2>{w.label}</h2>
        <span className="total">
          <b>{km(total, 1)}</b>
          <small>{active.length} {active.length === 1 ? "treino" : "treinos"}</small>
        </span>
      </div>
      {w.days && addDays(w.start, 6) >= today && (
        <details className="weekdays">
          <summary><Icon name="edit" size={18} /> Escolher os dias desta semana</summary>
          <DayChooser key={w.days.join()} action={saveWeekDays} value={w.days} start={w.start} />
          <p className="small muted">Se você mudar os dias, os ajustes feitos nos treinos desta semana voltam ao original.</p>
        </details>
      )}
      <ul className="list nav">
        {w.workouts.map((x) => {
          const state: DayState = runDates.has(x.date) ? "feito" : x.skipped ? "pulado" : x.date < today ? "perdido" : "planejado";
          const changed = x.km !== x.plannedKm || x.date !== x.plannedDate;
          return (
            <li key={x.plannedDate} className={state}>
              <Link href={`/treino/${x.plannedDate}`}>
                <span className="tilewrap">
                  <WorkoutIcon type={x.type} />
                  <StateMark state={state} />
                </span>
                <div className="grow">
                  <strong>{x.type}</strong>
                  <div className="small muted">
                    {dateBR(x.date)}
                    {x.date === today && " · hoje"}
                    {state === "feito" && " · feito"}
                    {state === "pulado" && " · pulado"}
                    {state === "perdido" && " · não feito"}
                    {changed && state !== "pulado" && " · ajustado"}
                  </div>
                </div>
                <b className="kmcol">{km(x.km)}</b>
                <Icon name="chevron" size={18} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

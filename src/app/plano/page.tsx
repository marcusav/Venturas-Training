import Link from "next/link";
import { listActivities } from "@/lib/db";
import { myPlan } from "@/lib/my-plan";
import { RUN_TYPES } from "@/lib/pipeline";
import { addDays, ATHLETE_GOAL, TARGET, todayLocal, WEEKDAYS, type PlanWeek } from "@/lib/plan";
import { requireAthleteId } from "@/lib/session";
import { dateBR, Icon, km, SectionTitle, StateMark, WorkoutIcon, type DayState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Plano() {
  const athleteId = await requireAthleteId();
  const [{ plan, days }, acts] = await Promise.all([myPlan(athleteId), listActivities(athleteId, 120)]);
  const runDates = new Set(acts.filter((r) => RUN_TYPES.has(r.sport_type)).map((r) => (r.start_date_local ?? "").slice(0, 10)));
  const today = todayLocal();
  const past = plan.filter((w) => addDays(w.start, 6) < today);
  const dayNames = [days.easy1, days.easy2, days.long].map((d) => WEEKDAYS[d].slice(0, 3)).join(", ");

  return (
    <main className="app">
      <header className="top">
        <h1>Plano</h1>
      </header>
      <section className="card">
        <SectionTitle icon="goal">Objetivo</SectionTitle>
        <p>{ATHLETE_GOAL}</p>
        <p className="small muted">{TARGET.note}</p>
        <Link className="setting" href="/ajustes">
          <Icon name="plan" />
          <span>Dias de treino <b>{dayNames}</b> (longo: {WEEKDAYS[days.long].toLowerCase()})</span>
          <Icon name="chevron" />
        </Link>
      </section>

      {past.length > 0 && (
        <details className="pastweeks">
          <summary>
            <Icon name="week" />
            <span className="grow">{past.length === 1 ? "1 semana anterior" : `${past.length} semanas anteriores`}</span>
            <Icon name="chevron" size={18} />
          </summary>
          {past.map((w) => <Week key={w.start} w={w} today={today} runDates={runDates} />)}
        </details>
      )}
      {plan.filter((w) => !past.includes(w)).map((w) => <Week key={w.start} w={w} today={today} runDates={runDates} />)}
    </main>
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

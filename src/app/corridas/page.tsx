import { verdictOf } from "@/lib/coach";
import { listActivities } from "@/lib/db";
import { RUN_TYPES } from "@/lib/pipeline";
import { requireAthleteId } from "@/lib/session";
import { RunItem, SyncButton } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Corridas() {
  const athleteId = await requireAthleteId();
  const runs = (await listActivities(athleteId, 120)).filter((r) => RUN_TYPES.has(r.sport_type));
  return (
    <main className="app">
      <header className="top">
        <h1>Corridas</h1>
        <SyncButton />
      </header>
      <section className="card">
        {runs.length === 0 ? (
          <p className="muted">Nenhuma corrida ainda. Toque em sincronizar para importar do Strava.</p>
        ) : (
          <ul className="list nav">
            {runs.map((r) => (
              <RunItem key={r.id} run={r} date={r.start_date_local ?? r.start_date.toISOString()} verdict={verdictOf(r.feedback)} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

import Link from "next/link";
import { getAthlete } from "@/lib/db";
import { myPlan } from "@/lib/my-plan";
import { requireAthleteId } from "@/lib/session";
import { DayChooser } from "@/components/DayChooser";
import { Icon, Notice, SectionTitle } from "@/components/ui";
import { saveTrainingDays } from "../actions";

export const dynamic = "force-dynamic";

export default async function Ajustes({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const athleteId = await requireAthleteId();
  const { ok, erro } = await searchParams;
  const [athlete, { days }] = await Promise.all([getAthlete(athleteId), myPlan(athleteId)]);

  return (
    <main className="app">
      <header className="top">
        <h1>Ajustes</h1>
      </header>

      {ok && <Notice>Dias de treino salvos. O plano já foi atualizado.</Notice>}
      {erro && <Notice tone="warn">Escolha cinco dias da semana.</Notice>}

      <section className="card">
        <SectionTitle icon="plan">Dias de treino</SectionTitle>
        <DayChooser action={saveTrainingDays} value={days} />
        <p className="small muted">
          Dias padrão, para as próximas semanas em que você não escolher outros. Para mudar só uma semana, use o Plano.
          Os ajustes feitos nos treinos das semanas que mudarem voltam ao original.
        </p>
      </section>

      <section className="card">
        <SectionTitle icon="user">Conta</SectionTitle>
        <ul className="list nav">
          <li>
            <div className="rowbtn">
              <Icon name="runs" />
              <span className="grow">Strava</span>
              <span className="small muted">{athlete ? `${athlete.firstname ?? ""} ${athlete.lastname ?? ""}`.trim() : ""}</span>
            </div>
          </li>
          <li>
            <form action="/api/sync" method="post">
              <button className="rowbtn" type="submit">
                <Icon name="sync" />
                <span className="grow">Sincronizar com o Strava</span>
              </button>
            </form>
          </li>
          <li>
            <Link href="/config">
              <Icon name="status" />
              <span className="grow">Status do app e webhook</span>
              <Icon name="chevron" size={18} />
            </Link>
          </li>
          <li>
            <form action="/api/auth/logout" method="post">
              <button className="rowbtn danger" type="submit">
                <Icon name="logout" />
                <span className="grow">Sair</span>
              </button>
            </form>
          </li>
        </ul>
      </section>
    </main>
  );
}

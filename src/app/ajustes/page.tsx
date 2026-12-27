import Link from "next/link";
import { getAthlete } from "@/lib/db";
import { myPlan } from "@/lib/my-plan";
import { WEEKDAYS } from "@/lib/plan";
import { requireAthleteId } from "@/lib/session";
import { Icon, Notice, SectionTitle, type WorkoutKind } from "@/components/ui";
import { saveTrainingDays } from "../actions";

export const dynamic = "force-dynamic";

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // segunda → domingo

function DaySelect({ name, value, label, icon }: { name: string; value: number; label: string; icon: WorkoutKind }) {
  return (
    <label className="field">
      <span className={`tile ${icon}`}><Icon name={icon} size={20} /></span>
      <span className="grow">{label}</span>
      <select name={name} defaultValue={value}>
        {ORDER.map((d) => (
          <option key={d} value={d}>{WEEKDAYS[d]}</option>
        ))}
      </select>
    </label>
  );
}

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
      {erro && <Notice tone="warn">Escolha cinco dias diferentes.</Notice>}

      <section className="card">
        <SectionTitle icon="plan">Dias de treino</SectionTitle>
        <form action={saveTrainingDays} className="form">
          <DaySelect name="quality" icon="interval" value={days.quality} label="Qualidade (intervalado ou ritmo)" />
          <DaySelect name="easy1" icon="easy" value={days.easy1} label="Rodagem leve 1" />
          <DaySelect name="easy2" icon="easy" value={days.easy2} label="Rodagem leve 2" />
          <DaySelect name="long" icon="long" value={days.long} label="Longo" />
          <DaySelect name="recovery" icon="recovery" value={days.recovery} label="Recuperação" />
          <p className="small muted">
            Vale para as próximas semanas. Para mudar só um treino, abra-o no Plano. Deixe pelo menos um dia de
            descanso antes do longo. Se a qualidade ficar colada no longo, o plano troca com uma rodagem leve.
          </p>
          <button className="btn wide" type="submit">Salvar dias</button>
        </form>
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

import Link from "next/link";
import { formatDuration, paceFromSpeed, type LoadResult, type LoadStatus } from "@/lib/analysis";
import { Icon, type IconName, WorkoutIcon, workoutKind } from "./icons";

export { Icon, WorkoutIcon, workoutKind, type IconName };

export const ZONE_COLORS = ["var(--z1)", "var(--z2)", "var(--z3)", "var(--z4)", "var(--z5)"];

const STATUS_CLASS: Record<LoadStatus, string> = {
  destreino: "warn",
  ideal: "ok",
  atenção: "warn",
  risco: "bad",
};

const STATUS_TEXT: Record<LoadStatus, string> = {
  destreino: "Volume abaixo do seu normal. Volte a subir aos poucos (até +15% por semana).",
  ideal: "Carga equilibrada: siga o plano.",
  atenção: "Carga subindo rápido. Não acrescente volume extra nesta semana.",
  risco: "Salto de carga alto: risco de lesão. Reduza a próxima sessão.",
};

/** Título de seção com ícone. */
export function SectionTitle({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <h2>
      <Icon name={icon} size={18} />
      {children}
    </h2>
  );
}

/** Topo das telas internas: botão de voltar e título. */
export function BackHeader({ href, label, title }: { href: string; label: string; title: string }) {
  return (
    <header className="top sub">
      <Link className="iconbtn" href={href} aria-label={`Voltar para ${label}`}>
        <Icon name="back" size={22} />
      </Link>
      <h1>{title}</h1>
    </header>
  );
}

export function SyncButton() {
  return (
    <form action="/api/sync" method="post">
      <button className="iconbtn" type="submit" aria-label="Sincronizar com o Strava" title="Sincronizar">
        <Icon name="sync" />
      </button>
    </form>
  );
}

const GAUGE_MAX = 2;

/** Régua do ACWR com as faixas de `classifyAcwr` (0,8 / 1,3 / 1,5). */
function AcwrGauge({ value }: { value: number }) {
  const pos = (Math.min(value, GAUGE_MAX) / GAUGE_MAX) * 100;
  return (
    <div className="gauge" aria-hidden="true">
      <div className="track">
        <i className="warn" style={{ flexGrow: 0.8 }} />
        <i className="ok" style={{ flexGrow: 0.5 }} />
        <i className="warn" style={{ flexGrow: 0.2 }} />
        <i className="bad" style={{ flexGrow: 0.5 }} />
        <b style={{ left: `${pos}%` }} />
      </div>
      <div className="ticks">
        <span style={{ left: "40%" }}>0,8</span>
        <span className="ideal" style={{ left: "52.5%" }}>ideal</span>
        <span style={{ left: "65%" }}>1,3</span>
        <span style={{ left: "75%" }}>1,5</span>
      </div>
    </div>
  );
}

export function LoadCard({ load }: { load: LoadResult }) {
  const max = Math.max(...load.weeks.map((w) => w.km), 1);
  return (
    <section className="card">
      <div className="row head">
        <SectionTitle icon="load">Carga de treino</SectionTitle>
        {load.status && <span className={`badge ${STATUS_CLASS[load.status]}`}>{load.status}</span>}
      </div>
      <div className="stats">
        <div className="stat">
          <b>{km(load.acuteKm, 1)}</b>
          <span>últimos 7 dias</span>
        </div>
        <div className="stat">
          <b>{km(load.chronicWeeklyKm, 1)}</b>
          <span>média semanal</span>
        </div>
        <div className="stat">
          <b>{load.acwr === null ? "—" : load.acwr.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
          <span>ACWR</span>
        </div>
      </div>
      {load.acwr !== null && <AcwrGauge value={load.acwr} />}
      {load.status && <p className="small muted">{STATUS_TEXT[load.status]}</p>}
      {load.weeklyJumpFlag && (
        <Notice tone="warn">
          Aumento de {Math.round(load.weekOverWeekPct ?? 0)}% sobre a semana anterior: acima do limite de 15%.
        </Notice>
      )}
      <h3>Km por semana</h3>
      <div className="bars">
        {load.weeks.map((w, i) => (
          <div key={w.start} className={i === load.weeks.length - 1 ? "now" : ""} title={`${km(w.km, 1)} em ${w.runs} corridas`}>
            <b>{w.km.toFixed(0)}</b>
            <i style={{ height: `${(w.km / max) * 64}%` }} />
            <small>{w.start.slice(8, 10)}/{w.start.slice(5, 7)}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Notice({ tone = "ok", children }: { tone?: "ok" | "warn"; children: React.ReactNode }) {
  return (
    <p className={`notice ${tone}`} role="status">
      <Icon name={tone === "ok" ? "check" : "alert"} size={18} />
      <span>{children}</span>
    </p>
  );
}

export function ZoneBar({ seconds }: { seconds: number[] }) {
  const total = seconds.reduce((a, b) => a + b, 0);
  if (!total) return <p className="small muted">Sem dados de frequência cardíaca.</p>;
  return (
    <>
      <div className="zonebar">
        {seconds.map((s, i) => (
          s > 0 && <div key={i} style={{ width: `${(s / total) * 100}%`, background: ZONE_COLORS[i] }} />
        ))}
      </div>
      <div className="legend">
        {seconds.map((s, i) => (
          <span key={i} style={{ ["--c" as string]: ZONE_COLORS[i] }}>
            Z{i + 1} {Math.round((s / total) * 100)}% · {formatDuration(s)}
          </span>
        ))}
      </div>
    </>
  );
}

export function runLine(r: { distance_m: number; moving_time_s: number; avg_speed: number | null; avg_hr: number | null }) {
  const parts = [
    km(r.distance_m / 1000, 2),
    formatDuration(r.moving_time_s),
    r.avg_speed ? `${paceFromSpeed(r.avg_speed)}/km` : null,
    r.avg_hr ? `${Math.round(r.avg_hr)} bpm` : null,
  ];
  return parts.filter(Boolean).join(" · ");
}

type RunNumbers = Parameters<typeof runLine>[0];

/** Tempo, pace e FC de uma corrida, cada um com seu ícone. */
export function RunMetrics({ run }: { run: RunNumbers }) {
  return (
    <div className="metrics">
      <span><Icon name="time" size={15} />{formatDuration(run.moving_time_s)}</span>
      {run.avg_speed ? <span><Icon name="pace" size={15} />{paceFromSpeed(run.avg_speed)}/km</span> : null}
      {run.avg_hr ? <span><Icon name="heart" size={15} />{Math.round(run.avg_hr)} bpm</span> : null}
    </div>
  );
}

/** Item da lista de corridas. */
export function RunItem({
  run,
  date,
  verdict,
}: {
  run: RunNumbers & { id: number; name: string | null };
  date: string;
  verdict: string | null;
}) {
  return (
    <li>
      <Link href={`/corridas/${run.id}`}>
        <span className="tile easy"><Icon name="easy" size={22} /></span>
        <div className="grow">
          <div className="itemtop">
            <strong>{run.name ?? "Corrida"}</strong>
            <b className="kmcol">{km(run.distance_m / 1000, 1)}</b>
          </div>
          <div className="small muted">{dateBR(date)}</div>
          <RunMetrics run={run} />
          {verdict && <div className="small muted clamp">{verdict}</div>}
        </div>
        <Icon name="chevron" size={18} />
      </Link>
    </li>
  );
}

/** Quilômetros no formato brasileiro (4,5 km). */
export function km(n: number, digits?: number) {
  return `${n.toLocaleString("pt-BR", digits === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: digits, maximumFractionDigits: digits })} km`;
}

export function dateBR(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  const wd = new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("pt-BR", {
    weekday: "short",
    timeZone: "UTC",
  });
  return `${wd.replace(".", "")} ${d}/${m}${y === String(new Date().getFullYear()) ? "" : `/${y}`}`;
}

const WD_SHORT = ["D", "S", "T", "Q", "Q", "S", "S"];

export type DayState = "feito" | "planejado" | "pulado" | "perdido" | "descanso" | "extra";

const STATE_ICON: Partial<Record<DayState, IconName>> = { feito: "check", extra: "check", pulado: "skip", perdido: "missed" };

/** Selo do estado do treino (feito, pulado, não feito), sempre com ícone além da cor. */
export function StateMark({ state }: { state: DayState }) {
  const icon = STATE_ICON[state];
  return icon ? <span className={`mark ${state}`}><Icon name={icon} size={12} /></span> : null;
}

const STATE_LABEL: Record<DayState, string> = {
  feito: "feito",
  extra: "corrida fora do plano",
  planejado: "planejado",
  pulado: "pulado",
  perdido: "não feito",
  descanso: "descanso",
};

/** Faixa com os 7 dias da semana (seg → dom): tipo de treino, km e status de cada um. */
export function WeekStrip({
  start,
  today,
  states,
  workouts,
}: {
  start: string;
  today: string;
  states: Record<string, DayState>;
  workouts: { date: string; type: string; km: number }[];
}) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${start}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
  return (
    <ol className="weekstrip">
      {days.map((d) => {
        const st = states[d] ?? "descanso";
        const w = workouts.find((x) => x.date === d);
        const icon: IconName = w ? workoutKind(w.type) : st === "extra" ? "easy" : "rest";
        return (
          <li key={d} className={`day ${st} ${w ? workoutKind(w.type) : ""} ${d === today ? "today" : ""}`}>
            <span className="sr">
              {dateBR(d)}: {w ? `${w.type}, ${km(w.km)}, ` : ""}{STATE_LABEL[st]}
            </span>
            <span aria-hidden="true">
              <small>{WD_SHORT[new Date(`${d}T12:00:00Z`).getUTCDay()]}</small>
              <b>{Number(d.slice(8, 10))}</b>
              <span className="ic"><Icon name={icon} size={18} /><StateMark state={st} /></span>
              <em>{w ? w.km.toLocaleString("pt-BR") : ""}</em>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

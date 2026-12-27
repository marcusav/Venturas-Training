"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { addDays, assignDays, RUNS_PER_WEEK, sortDays, WEEKDAYS } from "@/lib/plan";

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // segunda → domingo

function Save({ ready, label }: { ready: boolean; label: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn wide" type="submit" disabled={!ready || pending}>
      {pending ? "Salvando…" : label}
    </button>
  );
}

/** Escolha dos 5 dias de treino, de segunda a domingo. Com `start`, vale só para aquela semana. */
export function DayChooser({
  action,
  value,
  start,
  back,
  label = "Salvar dias",
}: {
  action: (formData: FormData) => Promise<void>;
  value: number[];
  start?: string;
  back?: string;
  label?: string;
}) {
  const [days, setDays] = useState(value);
  const missing = RUNS_PER_WEEK - days.length;
  const toggle = (d: number) => setDays((v) => (v.includes(d) ? v.filter((x) => x !== d) : sortDays([...v, d])));
  const hint =
    missing > 0
      ? `Escolha mais ${missing} ${missing === 1 ? "dia" : "dias"}.`
      : missing < 0
        ? `Tire ${-missing} ${missing === -1 ? "dia" : "dias"}: são ${RUNS_PER_WEEK} treinos.`
        : `Longo: ${WEEKDAYS[assignDays(days).long].toLowerCase()}.`;

  return (
    <form action={action} className="form">
      {start && <input type="hidden" name="start" value={start} />}
      {back && <input type="hidden" name="back" value={back} />}
      <div className="daychooser" role="group" aria-label="Dias de treino">
        {ORDER.map((d, i) => (
          <label key={d}>
            <input type="checkbox" name="day" value={d} checked={days.includes(d)} onChange={() => toggle(d)} aria-label={WEEKDAYS[d]} />
            <small>{WEEKDAYS[d].slice(0, 3).toLowerCase()}</small>
            {start && <b>{addDays(start, i).slice(8, 10)}</b>}
          </label>
        ))}
      </div>
      <p className="small muted" aria-live="polite">{hint}</p>
      <Save ready={missing === 0} label={label} />
    </form>
  );
}

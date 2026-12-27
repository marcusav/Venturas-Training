import { Icon, WorkoutIcon } from "./icons";

/** Distância em destaque. */
export function Big({ value }: { value: number }) {
  return (
    <div className="big">
      {value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
      <small>km</small>
    </div>
  );
}

/** Miolo do cartão de treino: tipo, distância, estrutura e alvo. */
export function WorkoutFace({ w }: { w: { type: string; km: number; structure: string; target: string; skipped?: boolean } }) {
  return (
    <>
      <div className="facetop">
        <Big value={w.km} />
        <WorkoutIcon type={w.type} size={30} />
      </div>
      <div className="title">{w.type}{w.skipped ? " (pulado)" : ""}</div>
      <ul className="facts">
        <li><Icon name="structure" size={18} /><span>{w.structure}</span></li>
        <li><Icon name="heart" size={18} /><span>{w.target}</span></li>
      </ul>
    </>
  );
}

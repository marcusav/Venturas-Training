import { Icon, Notice, type IconName } from "@/components/ui";

const FEATURES: { icon: IconName; text: string }[] = [
  { icon: "heart", text: "Zonas de FC e deriva cardíaca de cada corrida" },
  { icon: "load", text: "Controle de carga para evitar lesão" },
  { icon: "plan", text: "Plano semanal que você ajusta no celular" },
];

export default async function Login({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="login">
      <section className="hero">
        <span className="tile easy"><Icon name="easy" size={30} /></span>
        <h1>Ventura&apos;s Training</h1>
        <p className="sub">Seu treinador de corrida, com os dados do Strava.</p>
        <ul className="facts">
          {FEATURES.map((f) => (
            <li key={f.icon}><Icon name={f.icon} size={18} /><span>{f.text}</span></li>
          ))}
        </ul>
        {erro && <Notice tone="warn">{erro}</Notice>}
        <div className="actions">
          <a className="btn light wide" href="/api/auth/strava">Conectar com Strava</a>
        </div>
      </section>
    </main>
  );
}

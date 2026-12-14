import { describe, expect, it } from "vitest";
import { addDays, applyOverrides, buildPlan, nextWorkout, PLAN, validDays, weekFor, workoutOn } from "./plan";

describe("plano", () => {
  it("a partir da semana 5, treinos caem em terça, quinta e sábado", () => {
    for (const w of PLAN.slice(4)) {
      const days = w.workouts.map((x) => new Date(`${x.date}T12:00:00Z`).getUTCDay());
      expect(days).toEqual([2, 4, 6]);
    }
  });

  it("semana 2 tem 4 treinos (seg, qua, sex, sáb) e 20 km", () => {
    const w = PLAN[1];
    expect(w.workouts.map((x) => new Date(`${x.date}T12:00:00Z`).getUTCDay())).toEqual([1, 3, 5, 6]);
    expect(w.workouts.map((x) => x.km)).toEqual([4, 5, 4, 7]);
    expect(w.workouts[2].structure).toContain("3,5 km");
    expect(buildPlan({ easy1: 1, easy2: 3, long: 0 })[1].workouts.map((x) => x.date)).toEqual(w.workouts.map((x) => x.date));
  });

  it("semana 1 cai em quarta, quinta e sábado", () => {
    const days = PLAN[0].workouts.map((x) => new Date(`${x.date}T12:00:00Z`).getUTCDay());
    expect(days).toEqual([3, 4, 6]);
  });

  it("semana 3 como foi feita: segunda, sexta e sábado, independente dos dias escolhidos", () => {
    const w = PLAN[2];
    expect(w.workouts.map((x) => x.date)).toEqual(["2026-11-30", "2026-12-04", "2026-12-05"]);
    expect(w.workouts.map((x) => x.km)).toEqual([6.5, 6.5, 8.5]);
    expect(w.workouts[2].type).toBe("Longo");
    expect(buildPlan({ easy1: 1, easy2: 3, long: 0 })[2].workouts.map((x) => x.date)).toEqual(w.workouts.map((x) => x.date));
  });

  it("semana 4 como foi feita: qui e sex na rua; intervalado e longo não saíram", () => {
    const w = PLAN[3];
    expect(w.workouts.map((x) => x.date)).toEqual(["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(w.workouts.map((x) => x.type)).toEqual(["Intervalado Z3", "Rodagem leve", "Rodagem leve", "Longo"]);
    expect(w.workouts.map((x) => x.km)).toEqual([5, 6.5, 7, 8.5]);
    expect(w.workouts[0].structure).toContain("3×4 min em Z3 (FC 146–159)");
    expect(w.workouts[0].target).toContain("guie pela FC");
  });

  it("semana 5: intervalado na terça, leve na quinta, longo de 8 km no sábado (16 km)", () => {
    const w = PLAN[4];
    expect(w.workouts.map((x) => x.date)).toEqual(["2026-12-15", "2026-12-17", "2026-12-19"]);
    expect(w.workouts.map((x) => x.type)).toEqual(["Intervalado Z3", "Rodagem leve", "Longo"]);
    expect(w.workouts.map((x) => x.km)).toEqual([5, 3, 8]);
    expect(w.workouts[0].structure).toContain("3×4 min");
  });

  it("intervalado vai para a outra rodagem se a primeira cair na véspera do longo", () => {
    const w = buildPlan({ easy1: 5, easy2: 2, long: 6 })[4].workouts; // sex, ter, sáb
    expect(w.find((x) => x.type === "Intervalado Z3")?.date).toBe("2026-12-15");
    expect(w.find((x) => x.date === "2026-12-18")?.type).toBe("Rodagem leve");
  });

  it("volume semanal sobe no máximo ~20% entre semanas normais a partir da semana 5", () => {
    const tot = PLAN.slice(4).map((w) => w.workouts.reduce((s, x) => s + x.km, 0));
    expect(tot[0]).toBe(16);
    for (let i = 1; i < tot.length; i++) {
      if (!PLAN[4 + i].deload && !PLAN[3 + i].deload) expect(tot[i] / tot[i - 1]).toBeLessThanOrEqual(1.2);
    }
  });

  it("intervalado nunca cai na véspera do longo", () => {
    for (const w of PLAN) {
      const longo = w.workouts.find((x) => x.type.startsWith("Longo"));
      for (const x of w.workouts.filter((y) => y.type === "Intervalado Z3")) {
        expect(addDays(x.date, 1)).not.toBe(longo?.date);
      }
    }
  });

  it("primeiro 15 km no sábado 30/01/2027", () => {
    expect(workoutOn("2027-01-30")?.km).toBe(15);
    expect(PLAN.flatMap((w) => w.workouts).filter((x) => x.km >= 15).length).toBe(1);
  });

  it("longo nunca cresce mais que ~25% de uma semana normal para a outra", () => {
    const normal = PLAN.filter((w) => !w.deload).map((w) => w.workouts.find((x) => x.type.startsWith("Longo"))!.km);
    for (let i = 1; i < normal.length - 1; i++) {
      expect(normal[i] / normal[i - 1]).toBeLessThanOrEqual(1.26);
    }
  });

  it("encontra a semana de uma data", () => {
    expect(weekFor("2026-11-18")?.label).toContain("Semana 1");
    expect(weekFor("2027-02-01")).toBeNull();
  });

  it("usa os dias escolhidos pelo atleta (semana 1 mantém os dias fixos)", () => {
    const plan = buildPlan({ easy1: 1, easy2: 3, long: 0 }); // seg, qua, dom
    const w2 = plan[4].workouts;
    expect(w2.map((x) => new Date(`${x.date}T12:00:00Z`).getUTCDay())).toEqual([1, 3, 0]);
    expect(w2[2].type).toBe("Longo");
    expect(plan[0].workouts.map((x) => x.date)).toEqual(PLAN[0].workouts.map((x) => x.date));
  });

  it("dias inválidos voltam ao padrão", () => {
    expect(validDays({ easy1: 2, easy2: 2, long: 6 })).toBe(false);
    expect(buildPlan({ easy1: 2, easy2: 2, long: 6 })[1].workouts.map((x) => x.date)).toEqual(
      PLAN[1].workouts.map((x) => x.date),
    );
  });

  it("aplica km, mudança de dia e pulo, só dentro da mesma semana", () => {
    const [a, b, c] = PLAN[5].workouts; // 22/12 (intervalado), 24/12, 26/12
    const plan = applyOverrides(PLAN, [
      { plannedDate: a.plannedDate, km: 7.3 },
      { plannedDate: b.plannedDate, date: "2026-12-27", km: 6 },
      { plannedDate: c.plannedDate, date: "2027-01-02" }, // fora da semana: ignora
    ]);
    const w = plan[5].workouts;
    expect(w.map((x) => x.date)).toEqual(["2026-12-22", "2026-12-26", "2026-12-27"]);
    expect(w[0].km).toBe(7.5);
    expect(w[0].plannedKm).toBe(5);
    expect(w[0].structure).toContain("4×4 min"); // intervalado mantém a estrutura
    expect(w[2].structure).toContain("4,5 km contínuo");

    const skipped = applyOverrides(PLAN, [{ plannedDate: a.plannedDate, skipped: true }]);
    expect(workoutOn(a.plannedDate, skipped)).toBeNull();
    expect(nextWorkout(a.plannedDate, skipped)?.date).toBe(b.date);
  });
});

import { describe, expect, it } from "vitest";
import { addDays, applyOverrides, assignDays, buildPlan, DEFAULT_DAYS, nextWorkout, PLAN, validDays, weekFor, workoutOn } from "./plan";

describe("plano", () => {
  it("semanas 5 e 6 do plano antigo caem em terça, quinta e sábado", () => {
    for (const w of PLAN.slice(4, 6)) {
      const days = w.workouts.map((x) => new Date(`${x.date}T12:00:00Z`).getUTCDay());
      expect(days).toEqual([2, 4, 6]);
    }
  });

  it("semana 2 tem 4 treinos (seg, qua, sex, sáb) e 20 km", () => {
    const w = PLAN[1];
    expect(w.workouts.map((x) => new Date(`${x.date}T12:00:00Z`).getUTCDay())).toEqual([1, 3, 5, 6]);
    expect(w.workouts.map((x) => x.km)).toEqual([4, 5, 4, 7]);
    expect(w.workouts[2].structure).toContain("3,5 km");
    expect(buildPlan(DEFAULT_DAYS, {}, { easy1: 1, easy2: 3, long: 0 })[1].workouts.map((x) => x.date)).toEqual(w.workouts.map((x) => x.date));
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
    expect(buildPlan(DEFAULT_DAYS, {}, { easy1: 1, easy2: 3, long: 0 })[2].workouts.map((x) => x.date)).toEqual(w.workouts.map((x) => x.date));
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
    const w = buildPlan(DEFAULT_DAYS, {}, { easy1: 5, easy2: 2, long: 6 })[4].workouts; // sex, ter, sáb
    expect(w.find((x) => x.type === "Intervalado Z3")?.date).toBe("2026-12-15");
    expect(w.find((x) => x.date === "2026-12-18")?.type).toBe("Rodagem leve");
  });

  it("intervalado nunca cai na véspera do longo", () => {
    for (const w of PLAN) {
      const longo = w.workouts.find((x) => x.type.startsWith("Longo"));
      for (const x of w.workouts.filter((y) => y.type === "Intervalado Z3")) {
        expect(addDays(x.date, 1)).not.toBe(longo?.date);
      }
    }
  });

  it("encontra a semana de uma data", () => {
    expect(weekFor("2026-11-18")?.label).toContain("Semana 1");
    expect(weekFor("2027-06-01")).toBeNull();
  });

  it("plano antigo respeita os dias antigos (semana 1 mantém os dias fixos)", () => {
    const plan = buildPlan(DEFAULT_DAYS, {}, { easy1: 1, easy2: 3, long: 0 }); // seg, qua, dom
    const w2 = plan[4].workouts;
    expect(w2.map((x) => new Date(`${x.date}T12:00:00Z`).getUTCDay())).toEqual([1, 3, 0]);
    expect(w2[2].type).toBe("Longo");
    expect(plan[0].workouts.map((x) => x.date)).toEqual(PLAN[0].workouts.map((x) => x.date));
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

describe("ciclo de 21 km", () => {
  const cycle = PLAN.filter((w) => w.start >= "2026-12-28");
  const total = (w: (typeof PLAN)[number]) => w.workouts.reduce((s, x) => s + x.km, 0);
  const longOf = (w: (typeof PLAN)[number]) => Math.max(...w.workouts.map((x) => x.km));

  it("22 semanas seguidas, terminando na prova de 29/05/2027", () => {
    expect(cycle).toHaveLength(22);
    PLAN.forEach((w, i) => i && expect(w.start).toBe(addDays(PLAN[i - 1].start, 7)));
    expect(workoutOn("2027-05-29")).toMatchObject({ type: "Prova 21 km", km: 21.1 });
  });

  it("5 corridas por semana, no padrão seg, qua, qui, sex e sáb", () => {
    for (const w of cycle.slice(0, -1)) {
      expect(w.workouts.map((x) => new Date(`${x.date}T12:00:00Z`).getUTCDay())).toEqual([1, 3, 4, 5, 6]);
    }
  });

  it("nenhuma corrida menor que 5 km e semana 1 só com rodagens de 5 km", () => {
    for (const x of cycle.flatMap((w) => w.workouts)) expect(x.km).toBeGreaterThanOrEqual(5);
    expect(cycle[0].workouts.map((x) => [x.date, x.km])).toEqual([
      ["2026-12-28", 5], ["2026-12-30", 5], ["2026-12-31", 5], ["2027-01-01", 5], ["2027-01-02", 5],
    ]);
  });

  it("volume nunca sobe mais de 15% de uma semana para a outra, nem depois de alívio", () => {
    const t = cycle.map(total);
    expect(t.slice(0, -1)).toEqual([25, 26, 28, 26, 29.5, 32, 35, 30, 34, 37, 38, 33, 37.5, 40.5, 43, 36, 41, 44, 42, 36, 30]);
    for (let i = 1; i < t.length; i++) expect(t[i] / t[i - 1]).toBeLessThanOrEqual(1.15);
  });

  it("longo sobe no máximo 2 km sobre o maior já feito no ciclo", () => {
    let max = longOf(cycle[0]);
    for (const w of cycle.slice(1, -1)) {
      expect(longOf(w) - max).toBeLessThanOrEqual(2);
      max = Math.max(max, longOf(w));
    }
    expect(max).toBe(19);
  });

  it("qualidade só a partir da semana 5 e nunca nas de alívio", () => {
    const hard = (w: (typeof PLAN)[number]) => w.workouts.filter((x) => /Intervalado|^Ritmo/.test(x.type)).length;
    cycle.forEach((w, i) => expect(hard(w)).toBe(i < 4 || w.deload ? 0 : 1));
  });

  it("os km em ritmo cabem no treino", () => {
    for (const x of cycle.flatMap((w) => w.workouts)) if (x.paceGoal) expect(x.paceGoal.km).toBeLessThan(x.km);
  });

  it("distribui os treinos nos dias escolhidos", () => {
    // seg, qua, qui, sex, sáb: qualidade na quarta, o mais curto na véspera do longo
    expect(assignDays(DEFAULT_DAYS)).toEqual({ easy1: 1, quality: 3, easy2: 4, recovery: 5, long: 6 });
    expect(assignDays([0, 2, 3, 4, 6])).toEqual({ quality: 2, easy1: 3, easy2: 4, long: 6, recovery: 0 });
    expect(assignDays([1, 2, 3, 4, 5]).long).toBe(5);
  });

  it("em qualquer combinação de 5 dias, usa os 5 e deixa a qualidade longe do longo", () => {
    for (let a = 0; a < 7; a++) {
      for (let b = a + 1; b < 7; b++) {
        const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== a && d !== b);
        const x = assignDays(days);
        expect(Object.values(x).sort()).toEqual(days);
        expect(Math.abs(((x.quality + 6) % 7) - ((x.long + 6) % 7))).toBeGreaterThan(1);
      }
    }
  });

  it("a escolha de uma semana só muda aquela semana e mantém o volume", () => {
    const start = "2027-01-25";
    const plan = buildPlan(DEFAULT_DAYS, { [start]: [2, 3, 4, 6, 0], "2027-02-01": [1, 1, 2, 3, 4] });
    plan.forEach((w, i) => {
      if (w.start !== start) return expect(w).toEqual(PLAN[i]);
      expect(w.days).toEqual([2, 3, 4, 6, 0]);
      expect(w.workouts[4].date).toBe("2027-01-31"); // domingo é o último dia da semana
      expect(total(w)).toBe(total(PLAN[i]));
    });
  });

  it("dias inválidos voltam ao padrão", () => {
    expect(validDays([1, 1, 2, 3, 4])).toBe(false);
    expect(validDays([1, 2, 3, 4])).toBe(false);
    expect(buildPlan([1, 2, 3])).toEqual(PLAN);
  });

  it("mudar o km de um treino em blocos mantém a estrutura", () => {
    const x = workoutOn("2027-03-24")!;
    const y = workoutOn("2027-03-24", applyOverrides(PLAN, [{ plannedDate: x.plannedDate, km: 6 }]))!;
    expect(y.km).toBe(6);
    expect(y.structure).toBe(x.structure);
  });
});

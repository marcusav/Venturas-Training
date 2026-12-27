import { getPrefs, listOverrides } from "./db";
import { applyOverrides, buildPlan, DEFAULT_DAYS, validDays, type PlanWeek, type WeekDays } from "./plan";

export interface MyPlan {
  plan: PlanWeek[];
  /** Dias padrão do atleta. */
  days: number[];
  /** Semanas com dias escolhidos à parte. */
  weekDays: WeekDays;
}

/** Planilha do atleta: dias escolhidos + ajustes por treino. Cai no padrão se o banco falhar. */
export async function myPlan(athleteId: number): Promise<MyPlan> {
  try {
    const [prefs, overrides] = await Promise.all([getPrefs(athleteId), listOverrides(athleteId)]);
    const days = prefs.trainDays && validDays(prefs.trainDays) ? prefs.trainDays : DEFAULT_DAYS;
    const weekDays = prefs.weekDays ?? {};
    return { plan: applyOverrides(buildPlan(days, weekDays, prefs.days), overrides), days, weekDays };
  } catch (e) {
    console.error("myPlan", e);
    return { plan: buildPlan(), days: DEFAULT_DAYS, weekDays: {} };
  }
}

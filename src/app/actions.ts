"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteOverride, deleteOverridesBetween, getPrefs, listOverrides, saveOverride, savePrefs } from "@/lib/db";
import { myPlan } from "@/lib/my-plan";
import { addDays, sortDays, todayLocal, validDays, type WorkoutOverride } from "@/lib/plan";
import { requireAthleteId } from "@/lib/session";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function context(plannedDate: string) {
  if (!DATE.test(plannedDate)) throw new Error("data inválida");
  const athleteId = await requireAthleteId();
  const { plan } = await myPlan(athleteId);
  const week = plan.find((w) => w.workouts.some((x) => x.plannedDate === plannedDate));
  const workout = week?.workouts.find((x) => x.plannedDate === plannedDate);
  if (!week || !workout) throw new Error("treino não encontrado");
  const existing = (await listOverrides(athleteId)).find((o) => o.plannedDate === plannedDate);
  const base: WorkoutOverride = existing ?? { plannedDate };
  return { athleteId, week, workout, base };
}

function done(plannedDate: string, back?: string) {
  revalidatePath("/", "layout");
  redirect(back && back.startsWith("/") ? back : `/treino/${plannedDate}`);
}

export async function changeKm(formData: FormData) {
  const plannedDate = String(formData.get("plannedDate"));
  const delta = Number(formData.get("delta"));
  const { athleteId, workout, base } = await context(plannedDate);
  const next = Math.min(25, Math.max(1, Math.round((workout.km + delta) * 2) / 2));
  await saveOverride(athleteId, { ...base, km: next === workout.plannedKm ? null : next });
  done(plannedDate);
}

export async function moveWorkout(formData: FormData) {
  const plannedDate = String(formData.get("plannedDate"));
  const date = String(formData.get("date"));
  const { athleteId, week, workout, base } = await context(plannedDate);
  if (!DATE.test(date)) throw new Error("data inválida");
  const taken = week.workouts.some((x) => x.plannedDate !== plannedDate && x.date === date && !x.skipped);
  if (!taken) {
    await saveOverride(athleteId, { ...base, date: date === workout.plannedDate ? null : date });
  }
  done(plannedDate);
}

export async function toggleSkip(formData: FormData) {
  const plannedDate = String(formData.get("plannedDate"));
  const back = formData.get("back")?.toString();
  const { athleteId, workout, base } = await context(plannedDate);
  await saveOverride(athleteId, { ...base, skipped: !workout.skipped });
  done(plannedDate, back);
}

export async function resetWorkout(formData: FormData) {
  const plannedDate = String(formData.get("plannedDate"));
  const { athleteId } = await context(plannedDate);
  await deleteOverride(athleteId, plannedDate);
  done(plannedDate);
}

const sameDays = (a: number[], b: number[]) => sortDays(a).join() === sortDays(b).join();

function daysFrom(formData: FormData): number[] | null {
  const days = formData.getAll("day").map(Number);
  return validDays(days) ? sortDays(days) : null;
}

/** Dias padrão: valem para as semanas futuras sem escolha própria. */
export async function saveTrainingDays(formData: FormData) {
  const athleteId = await requireAthleteId();
  const days = daysFrom(formData);
  if (!days) redirect("/ajustes?erro=dias");
  const [prefs, { plan }] = await Promise.all([getPrefs(athleteId), myPlan(athleteId)]);
  const today = todayLocal();
  // Congela as semanas que já começaram, para o histórico não mudar de dia.
  const weekDays = { ...prefs.weekDays };
  for (const w of plan) if (w.days && w.start <= today) weekDays[w.start] ??= w.days;
  await savePrefs(athleteId, { ...prefs, trainDays: days, weekDays });
  // A chave dos ajustes por treino é a data original: se os dias mudam, eles deixam de valer.
  for (const w of plan) {
    if (w.days && !weekDays[w.start] && !sameDays(w.days, days)) {
      await deleteOverridesBetween(athleteId, w.start, addDays(w.start, 6));
    }
  }
  revalidatePath("/", "layout");
  redirect("/ajustes?ok=dias");
}

/** Dias de uma semana específica. */
export async function saveWeekDays(formData: FormData) {
  const athleteId = await requireAthleteId();
  const start = String(formData.get("start"));
  const back = formData.get("back") === "/" ? "/" : "/plano";
  const [prefs, { plan }] = await Promise.all([getPrefs(athleteId), myPlan(athleteId)]);
  const week = plan.find((w) => w.start === start);
  const days = daysFrom(formData);
  if (!week?.days || !days) redirect(`${back}?erro=dias`);
  await savePrefs(athleteId, { ...prefs, weekDays: { ...prefs.weekDays, [start]: days } });
  if (!sameDays(week.days, days)) await deleteOverridesBetween(athleteId, start, addDays(start, 6));
  revalidatePath("/", "layout");
  redirect(`${back}?ok=dias`);
}

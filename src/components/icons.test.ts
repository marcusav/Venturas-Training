import { describe, expect, it } from "vitest";
import { workoutKind } from "./icons";

describe("workoutKind", () => {
  it.each([
    ["Rodagem leve", "easy"],
    ["Leve + strides", "strides"],
    ["Intervalado Z3", "interval"],
    ["Ritmo de 21 km", "tempo"],
    ["Recuperação", "recovery"],
    ["Longo", "long"],
    ["Longo 15 km", "long"],
    ["Longo com ritmo", "long"],
    ["Teste 10 km", "race"],
    ["Prova 21 km", "race"],
    ["Tipo novo", "easy"],
  ])("%s → %s", (type, kind) => expect(workoutKind(type)).toBe(kind));
});

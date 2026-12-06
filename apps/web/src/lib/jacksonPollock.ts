export type JP7Sex = "male" | "female";
export type JP7Sites = {
  chest: number; midaxillary: number; triceps: number; subscapular: number;
  abdomen: number; suprailiac: number; thigh: number;
};
export type JP7Result = {
  sumMm: number; density: number; bodyFatPercent: number;
  fatMassKg?: number; fatFreeMassKg?: number; calculationVersion: "JP7-Siri-1";
};
export const JP7_SITE_LABELS: { key: keyof JP7Sites; label: string }[] = [
  { key: "chest", label: "Peitoral" },
  { key: "midaxillary", label: "Axilar média" },
  { key: "triceps", label: "Tríceps" },
  { key: "subscapular", label: "Subescapular" },
  { key: "abdomen", label: "Abdômen" },
  { key: "suprailiac", label: "Supra-ilíaca" },
  { key: "thigh", label: "Coxa" },
];
export function calculateJacksonPollock7(
  sites: Partial<JP7Sites>, ageYears: number, sex: JP7Sex, weightKg?: number,
): JP7Result {
  const keys = JP7_SITE_LABELS.map(({ key }) => key);
  if (!Number.isInteger(ageYears) || ageYears < 18 || ageYears > 100)
    throw new Error("Informe uma idade válida entre 18 e 100 anos para esta equação.");
  if (keys.some((key) => !Number.isFinite(sites[key]) || (sites[key] as number) <= 0))
    throw new Error("Preencha as sete dobras com valores maiores que zero.");
  if (weightKg !== undefined && (!Number.isFinite(weightKg) || weightKg <= 0))
    throw new Error("O peso deve ser maior que zero.");
  const sumMm = keys.reduce((sum, key) => sum + (sites[key] as number), 0);
  const density = sex === "male"
    ? 1.112 - 0.00043499 * sumMm + 0.00000055 * sumMm ** 2 - 0.00028826 * ageYears
    : 1.097 - 0.00046971 * sumMm + 0.00000056 * sumMm ** 2 - 0.00012828 * ageYears;
  if (!Number.isFinite(density) || density <= 0) throw new Error("Não foi possível calcular a densidade corporal.");
  const bodyFatPercent = 495 / density - 450;
  if (!Number.isFinite(bodyFatPercent) || bodyFatPercent < 0 || bodyFatPercent > 75)
    throw new Error("Resultado fora do intervalo esperado. Confira as medidas e o protocolo.");
  return {
    sumMm: Number(sumMm.toFixed(2)), density: Number(density.toFixed(6)),
    bodyFatPercent: Number(bodyFatPercent.toFixed(2)),
    ...(weightKg ? {
      fatMassKg: Number((weightKg * bodyFatPercent / 100).toFixed(2)),
      fatFreeMassKg: Number((weightKg * (1 - bodyFatPercent / 100)).toFixed(2)),
    } : {}),
    calculationVersion: "JP7-Siri-1",
  };
}
export function calculateBmi(weightKg: number, heightCm: number): number {
  if (weightKg <= 0 || heightCm <= 0) throw new Error("Peso e altura devem ser maiores que zero.");
  return Number((weightKg / ((heightCm / 100) ** 2)).toFixed(2));
}

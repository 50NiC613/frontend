/**
 * Shared utility for the active renewal month context.
 * Stored in sessionStorage under the key "ajm_renewal_month".
 *
 * Shape: { year: number; month: number; label: string }
 *   - month is 0-indexed (Jan = 0, Dec = 11)
 *   - label is a human-readable string like "Mayo 2026"
 */

export interface RenewalMonth {
  year: number;
  month: number; // 0-indexed
  label: string; // e.g. "May 2026"
  labelEs: string; // e.g. "Mayo 2026"
}

const KEY = "ajm_renewal_month";

const MONTHS_ES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export function buildRenewalMonth(year: number, month: number): RenewalMonth {
  const date = new Date(year, month, 1);
  const labelEn = date.toLocaleString("en-US", { month: "long", year: "numeric" });
  const labelEs = `${MONTHS_ES[month]} ${year}`;
  return { year, month, label: labelEn, labelEs };
}

export function saveRenewalMonth(rm: RenewalMonth): void {
  sessionStorage.setItem(KEY, JSON.stringify(rm));
}

export function loadRenewalMonth(): RenewalMonth | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as RenewalMonth;
  } catch {
    return null;
  }
}

/** Returns the label (English) or a fallback string */
export function getRenewalMonthLabel(): string {
  const rm = loadRenewalMonth();
  return rm ? rm.label : "";
}

/** Returns the Spanish label or a fallback string */
export function getRenewalMonthLabelEs(): string {
  const rm = loadRenewalMonth();
  return rm ? rm.labelEs : "";
}

/** Returns a filename-safe string like "Mayo_2026" */
export function getRenewalMonthFilename(): string {
  const rm = loadRenewalMonth();
  if (!rm) return new Date().toLocaleString("en-US", { month: "long", year: "numeric" }).replace(" ", "_");
  return rm.labelEs.replace(" ", "_");
}

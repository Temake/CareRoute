export const API_URL = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export type FieldIssue = { field: string; message: string };

export class ApiError extends Error {
  constructor(public status: number, message: string, public issues: { errors: FieldIssue[]; warnings: FieldIssue[] } | null = null) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const base = typeof window === "undefined" ? API_URL : "";
  const res = await fetch(`${base}${path}`, { cache: "no-store", credentials: "same-origin", ...init });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const d = body.detail;
    if (d && typeof d === "object" && !Array.isArray(d)) throw new ApiError(res.status, d.message ?? "Request failed", d);
    const msg = typeof d === "string" ? d : Array.isArray(d) ? d.map((x: { msg: string }) => x.msg).join("; ") : `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return res.json();
}

export const post = <T,>(path: string, body: unknown = {}) =>
  api<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export type SessionUser = { username: string; name: string; role: string; role_label: string; facility_id: string | null; facility: string };

export type Labelled<T> = { data: T; label: string; source?: string };

export type Finding = { id: string; title: string; value: number; unit: string; statement: string; caveat: string };

export type RegionIntel = {
  system_id: number;
  region_name: string;
  country_name: string;
  pressure_index: number;
  recovery_index: number;
  pressure_level: string;
  operational_pressure: number;
  workforce_pressure: number;
  resource_scarcity: number;
  health_outcome_pressure: number;
  dominant_pressure: string;
  baseline_pressure: number;
  peak_year: number;
  peak_pressure: number;
  remaining_recovery_gap: number;
  recovery_status: string;
  strategic_segment: string;
  recommended_intervention: string;
  pressure_rank: number;
};

export type PressureRow = Record<string, number | string> & { year: number; pressure_index: number };

export type RegionDetail = {
  region: { system_id: number; region_name: string; country_name: string; income_group: string; population: number };
  intelligence: RegionIntel;
  pressure: PressureRow[];
  recovery: { metric: string; baseline_2019: number; acute_value: number; acute_period: string; value_2024: number; recovery_fraction: number | null; status: string }[];
  trends: Record<string, { unit: string; points: { period: string; value: number }[] }>;
  allocation: Record<string, number | string> | null;
  weights: { dimensions: Record<string, number>; dimension_indicators: Record<string, string[]> };
  forecast: { rows: { metric: string; predicted: number; actual: number; benchmark_prediction: number; model: string; mae: number; rmse_improvement_pct: number }[]; note: string };
};

export type Freshness = { state: "recent" | "ageing" | "unverified"; hours_ago: number; updated_at: string; verified: boolean };

export type Catalog = {
  services: { code: string; name: string; emergency: boolean; items: string[] }[];
  items: { code: string; name: string; unit: string; storage: string }[];
  tiers: Record<string, string>;
  locations: { id: string; name: string; x_km: number; y_km: number }[];
  demo_system_id: number;
};

export type MatchResult = {
  rank: number;
  facility: { id: string; name: string; tier: string; tier_label: string; x_km: number; y_km: number; contact: string };
  score: number;
  distance_km: number;
  components: Record<string, { score: number; weight: number; detail: string }>;
  reasons: string[];
  warnings: string[];
  freshness: Freshness;
  confirm: string;
};

export type MatchResponse = {
  service: { code: string; name: string };
  emergency: boolean;
  message: string | null;
  results: MatchResult[];
  excluded: { facility: { id: string; name: string; tier_label: string }; reason: string }[];
  weights: Record<string, number>;
};

export type FacilitySummary = {
  id: string;
  name: string;
  tier: string;
  tier_label: string;
  x_km: number;
  y_km: number;
  operating_status: string;
  freshness: Freshness;
  capacity: { capacity_unit: string; capacity_total: number; capacity_available: number } | null;
  alerts: { low: number; near_expiry: number; stale: boolean };
};

export const label = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
export const fmt = (n: number, d = 1) => n.toLocaleString("en-GB", { maximumFractionDigits: d, minimumFractionDigits: d });

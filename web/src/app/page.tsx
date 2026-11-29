import Link from "next/link";
import { CountryBars } from "@/components/charts";
import { Badge, DataNote, ErrorState, PageHeader, levelTone } from "@/components/ui";
import { api, fmt, label, type Finding, type Labelled, type RegionIntel } from "@/lib/api";

export default async function Overview() {
  try {
    const [findings, countries, top] = await Promise.all([
      api<Labelled<Finding[]>>("/api/findings"),
      api<Labelled<{ country: string; mean_pressure: number; regions: number; priority_regions: number }[]> & { aggregation: string }>("/api/countries"),
      api<Labelled<RegionIntel[]>>("/api/regions?limit=8"),
    ]);
    const bars = countries.data.slice(0, 12).map((c) => ({ ...c, highlight: c.country === "United Kingdom" }));

    return (
      <>
        <PageHeader
          title="Healthcare resource intelligence"
          subtitle="CareRoute turns regional pressure analysis into facility-level action: matching patients to facilities that are actually ready, and moving supplies before buying new ones."
        />

        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {findings.data.map((f) => (
            <article key={f.id} className="card">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-medium text-slate-600">{f.title}</h2>
                <span className="text-xs text-slate-400">{f.id}</span>
              </div>
              <p className="mt-2 text-3xl font-semibold text-brand-700">
                {fmt(f.value, f.unit === "regions" ? 0 : 2)}
                <span className="ml-1 text-sm font-normal text-slate-500">{f.unit === "%" ? "%" : label(f.unit)}</span>
              </p>
              <p className="mt-2 text-sm text-slate-700">{f.statement}</p>
              <DataNote>{f.caveat}</DataNote>
            </article>
          ))}
          <article className="card border-brand-100 bg-brand-50">
            <h2 className="text-sm font-medium text-brand-700">Demo focus: United Kingdom Region 09</h2>
            <p className="mt-2 text-sm text-slate-700">
              The UK has the highest 2024 pressure of any high-income country in the scenario, and Region 09 ranks first
              for resource allocation. The facility demo shows how CareRoute would act inside it.
            </p>
            <div className="mt-4 flex gap-2">
              <Link href="/regions/9" className="rounded-md bg-brand-600 px-3 py-1.5 text-sm text-white hover:bg-brand-700">Region 09 profile</Link>
              <Link href="/find" className="rounded-md border border-brand-600 px-3 py-1.5 text-sm text-brand-700 hover:bg-white">Find care</Link>
            </div>
          </article>
        </section>

        <section className="mt-8 grid gap-4 lg:grid-cols-5">
          <div className="card lg:col-span-3">
            <h2 className="font-medium">Mean 2024 pressure index by country (top 12)</h2>
            <CountryBars data={bars} />
            <DataNote>{countries.aggregation}. {countries.label}</DataNote>
          </div>
          <div className="card lg:col-span-2">
            <h2 className="font-medium">Highest-pressure regions, 2024</h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {top.data.map((r) => (
                <li key={r.system_id} className="flex items-center justify-between py-2 text-sm">
                  <Link href={`/regions/${r.system_id}`} className="hover:text-brand-700">
                    <span className="mr-2 text-slate-400">#{r.pressure_rank}</span>
                    {r.region_name}
                  </Link>
                  <Badge tone={levelTone(r.pressure_level)}>{fmt(r.pressure_index)}</Badge>
                </li>
              ))}
            </ul>
            <DataNote>{top.label}</DataNote>
          </div>
        </section>
      </>
    );
  } catch (e) {
    return <ErrorState error={e} />;
  }
}

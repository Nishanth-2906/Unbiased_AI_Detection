import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/**
 * BiasReport
 * ----------
 * Visual layer for the audit results returned by the backend.
 *
 *   - Hero card: AI Health Score + plain-language verdict
 *   - Per-feature cards: severity badge, key metrics, group breakdown
 *     bar chart, and an actionable mitigation list
 *
 * If `report` is null we fall back to deterministic mock data so the
 * component is independently demoable / styleable.
 */
export default function BiasReport({ report, onBack }) {
  const data = report ?? MOCK_REPORT;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <button
            onClick={onBack}
            className="g-btn-ghost -ml-3"
          >
            ← Back to dashboard
          </button>
          <h1 className="mt-2 text-3xl font-medium tracking-tight text-ink">
            Fairness audit report
          </h1>
          <p className="mt-1 text-ink-muted">
            Outcome:&nbsp;
            <span className="font-medium text-ink">
              {data.summary.outcome_column}
            </span>
            &nbsp;·&nbsp;Favourable value:&nbsp;
            <span className="font-medium text-ink">
              {String(data.summary.favourable_outcome)}
            </span>
            &nbsp;·&nbsp;{data.summary.rows_analyzed.toLocaleString()} rows
          </p>
        </div>
        <button className="g-btn-primary">Export PDF</button>
      </div>

      <HealthHero summary={data.summary} />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {data.features.map((f) => (
          <FeatureCard key={f.feature} feature={f} />
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Hero — AI Health Score                                                     */
/* -------------------------------------------------------------------------- */

function HealthHero({ summary }) {
  const score = summary.ai_health_score;
  const tone = scoreTone(score);

  return (
    <section className="g-card p-8 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
      <div className="md:col-span-1 flex items-center gap-6">
        <ScoreRing value={score} color={tone.ring} />
        <div>
          <div className="text-xs uppercase tracking-wider text-ink-subtle">
            AI Health Score
          </div>
          <div className="mt-1 text-4xl font-medium tabular-nums">
            {score}
            <span className="text-ink-subtle text-2xl">/100</span>
          </div>
          <div className={`mt-2 g-pill ${tone.pill}`}>
            <Dot color={tone.dotHex} /> {tone.label}
          </div>
        </div>
      </div>
      <div className="md:col-span-2 text-ink-muted leading-relaxed">
        <h3 className="text-lg font-medium text-ink mb-2">Verdict</h3>
        <p>{summary.verdict}</p>
        <p className="mt-3 text-sm">
          The score is a weighted roll-up of every protected attribute analysed.
          Critical findings have an outsized impact — fix them first before
          re-running the audit.
        </p>
      </div>
    </section>
  );
}

function ScoreRing({ value, color }) {
  // Simple SVG ring — no extra deps beyond recharts.
  const r = 38;
  const c = 2 * Math.PI * r;
  const dash = (value / 100) * c;
  return (
    <svg width="104" height="104" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r={r} stroke="#f1f3f4" strokeWidth="10" fill="none" />
      <circle
        cx="50"
        cy="50"
        r={r}
        stroke={color}
        strokeWidth="10"
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${c}`}
        transform="rotate(-90 50 50)"
      />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Per-feature card                                                           */
/* -------------------------------------------------------------------------- */

function FeatureCard({ feature }) {
  const tone = severityTone(feature.severity);
  const metrics = feature.metrics;

  return (
    <article className="g-card p-6 flex flex-col">
      <header className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider text-ink-subtle">
            Protected attribute
          </div>
          <h3 className="mt-1 text-xl font-medium text-ink">
            {feature.feature}
          </h3>
          <div className="mt-1 text-xs text-ink-subtle">
            Privileged group:&nbsp;
            <span className="font-medium text-ink-muted">
              {String(feature.privileged_value)}
            </span>
          </div>
        </div>
        <div className={`g-pill ${tone.pill}`}>
          <Dot color={tone.dotHex} /> {tone.label}
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Metric label="Disparate impact" value={metrics.disparate_impact} hint="≥ 0.80 healthy" />
        <Metric
          label="Statistical parity Δ"
          value={metrics.statistical_parity_difference}
          hint="closer to 0 is fairer"
        />
        <Metric
          label="Favourable rate (priv.)"
          value={metrics.demographic_parity_priv}
          asPct
        />
        <Metric
          label="Favourable rate (unpriv.)"
          value={metrics.demographic_parity_unpriv}
          asPct
        />
      </div>

      <div className="mt-6">
        <div className="text-xs font-medium text-ink-muted mb-2">
          Group breakdown — favourable outcome rate
        </div>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={feature.groups}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              barSize={28}
            >
              <CartesianGrid stroke="#f1f3f4" vertical={false} />
              <XAxis
                dataKey="group"
                tick={{ fontSize: 12, fill: "#5f6368" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => `${Math.round(v * 100)}%`}
                tick={{ fontSize: 12, fill: "#5f6368" }}
                axisLine={false}
                tickLine={false}
                domain={[0, 1]}
              />
              <Tooltip
                cursor={{ fill: "#f8f9fa" }}
                formatter={(v) => `${(v * 100).toFixed(1)}%`}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid rgba(0,0,0,0.06)",
                  boxShadow: "0 4px 14px rgba(0,0,0,0.08)",
                  fontSize: 12,
                }}
              />
              <Bar dataKey="favourable_rate" radius={[8, 8, 0, 0]}>
                {feature.groups.map((g, i) => (
                  <Cell key={i} fill={tone.bar} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <MitigationList items={feature.mitigation} severity={feature.severity} />
    </article>
  );
}

function Metric({ label, value, hint, asPct }) {
  const display = asPct
    ? `${(value * 100).toFixed(1)}%`
    : Number(value).toFixed(2);
  return (
    <div className="rounded-xl bg-surface-variant px-4 py-3">
      <div className="text-[11px] uppercase tracking-wider text-ink-subtle">
        {label}
      </div>
      <div className="mt-1 text-xl font-medium tabular-nums text-ink">
        {display}
      </div>
      {hint && <div className="mt-0.5 text-[11px] text-ink-subtle">{hint}</div>}
    </div>
  );
}

function MitigationList({ items, severity }) {
  const tone = severityTone(severity);
  return (
    <div className="mt-6">
      <div className="text-xs font-medium text-ink-muted mb-2">
        Recommended actions
      </div>
      <ul className="space-y-2">
        {items.map((m, i) => (
          <li
            key={i}
            className={`rounded-xl border px-4 py-3 ${tone.alertBg} ${tone.alertBorder}`}
          >
            <div className={`text-sm font-medium ${tone.alertText}`}>
              {m.title}
            </div>
            <div className="text-sm text-ink-muted mt-0.5 leading-relaxed">
              {m.detail}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tiny visual helpers                                                        */
/* -------------------------------------------------------------------------- */

function Dot({ color }) {
  return (
    <span
      className="inline-block h-1.5 w-1.5 rounded-full"
      style={{ background: color }}
    />
  );
}

function severityTone(severity) {
  switch (severity) {
    case "critical":
      return {
        label: "Critical",
        pill: "bg-red-50 text-bad",
        dotHex: "#c5221f",
        bar: "#c5221f",
        alertBg: "bg-red-50/70",
        alertBorder: "border-red-200/70",
        alertText: "text-bad",
      };
    case "watch":
      return {
        label: "Watch",
        pill: "bg-amber-50 text-warn",
        dotHex: "#b06000",
        bar: "#f9ab00",
        alertBg: "bg-amber-50/70",
        alertBorder: "border-amber-200/70",
        alertText: "text-warn",
      };
    default:
      return {
        label: "Healthy",
        pill: "bg-emerald-50 text-good",
        dotHex: "#137333",
        bar: "#34a853",
        alertBg: "bg-emerald-50/70",
        alertBorder: "border-emerald-200/70",
        alertText: "text-good",
      };
  }
}

function scoreTone(score) {
  if (score >= 85)
    return { label: "Healthy", ring: "#34a853", pill: "bg-emerald-50 text-good", dotHex: "#137333" };
  if (score >= 60)
    return { label: "Watch", ring: "#f9ab00", pill: "bg-amber-50 text-warn", dotHex: "#b06000" };
  return { label: "Critical", ring: "#c5221f", pill: "bg-red-50 text-bad", dotHex: "#c5221f" };
}

/* -------------------------------------------------------------------------- */
/* Demo data — used when no live report has been generated yet                */
/* -------------------------------------------------------------------------- */

const MOCK_REPORT = {
  summary: {
    rows_analyzed: 12480,
    outcome_column: "hired",
    favourable_outcome: 1,
    ai_health_score: 62,
    verdict: "Watch — investigate flagged features before deployment.",
  },
  features: [
    {
      feature: "gender",
      privileged_value: "male",
      severity: "critical",
      groups: [
        { group: "male", count: 7420, favourable_rate: 0.41 },
        { group: "female", count: 4810, favourable_rate: 0.27 },
        { group: "non-binary", count: 250, favourable_rate: 0.22 },
      ],
      metrics: {
        demographic_parity_priv: 0.41,
        demographic_parity_unpriv: 0.27,
        disparate_impact: 0.66,
        statistical_parity_difference: -0.14,
      },
      mitigation: [
        {
          title: "Halt deployment & escalate",
          detail:
            "Disparate impact on 'gender' falls below the 80% rule. Pause rollout and notify the responsible AI lead.",
        },
        {
          title: "Reweighing (pre-processing)",
          detail:
            "Apply instance reweighing so under-represented groups receive higher sample weights during training.",
        },
      ],
    },
    {
      feature: "age_group",
      privileged_value: "30-45",
      severity: "watch",
      groups: [
        { group: "30-45", count: 5600, favourable_rate: 0.38 },
        { group: "18-29", count: 3900, favourable_rate: 0.34 },
        { group: "46-60", count: 2400, favourable_rate: 0.31 },
        { group: "60+", count: 580, favourable_rate: 0.26 },
      ],
      metrics: {
        demographic_parity_priv: 0.38,
        demographic_parity_unpriv: 0.32,
        disparate_impact: 0.84,
        statistical_parity_difference: -0.06,
      },
      mitigation: [
        {
          title: "Threshold adjustment (post-processing)",
          detail:
            "Use group-specific decision thresholds for 'age_group' to equalise true-positive rates without retraining.",
        },
      ],
    },
  ],
};

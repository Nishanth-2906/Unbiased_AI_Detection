import { useCallback, useRef, useState } from "react";

/**
 * Dashboard
 * ---------
 * The landing surface of the console. Three responsibilities:
 *
 *   1. Drag-and-drop dataset upload (CSV / JSON).
 *   2. Instant high-level summary of the uploaded dataset
 *      (rows, columns, suspected protected attributes).
 *   3. A configurable "Run audit" panel that triggers the backend
 *      analysis and lifts the report up to <App/>.
 *
 * The empty state is *intentionally* the most polished part of this
 * component — Google products earn trust in the first 3 seconds.
 */
const API_BASE = "http://localhost:8081/api/v1";

export default function Dashboard({ onReportReady }) {
  const [dataset, setDataset] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const handleUpload = useCallback(async (file) => {
    setError(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API_BASE}/datasets`, {
        method: "POST",
        body: fd,
      });
      if (!res.ok) throw new Error(`Upload failed (${res.status})`);
      setDataset(await res.json());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, []);

  const handleRunAudit = useCallback(
    async ({ outcomeColumn, protectedAttrs }) => {
      if (!dataset) return;
      setBusy(true);
      setError(null);
      try {
        const fd = new FormData();
        fd.append("dataset_id", dataset.dataset_id);
        fd.append("outcome_column", outcomeColumn);
        fd.append("protected_attributes", JSON.stringify(protectedAttrs));
        const res = await fetch(`${API_BASE}/analyze`, {
          method: "POST",
          body: fd,
        });
        if (!res.ok) throw new Error(`Analysis failed (${res.status})`);
        onReportReady(await res.json());
      } catch (e) {
        setError(e.message);
      } finally {
        setBusy(false);
      }
    },
    [dataset, onReportReady]
  );

  return (
    <div className="space-y-8">
      <PageHeading
        eyebrow="Audit"
        title="Inspect a dataset for hidden bias"
        subtitle="Upload a CSV or JSON dataset and we'll surface where outcomes diverge across protected groups — with concrete fixes you can act on."
      />

      <SummaryStrip dataset={dataset} />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3">
          <Dropzone busy={busy} onFile={handleUpload} />
        </div>
        <div className="lg:col-span-2">
          <AuditPanel
            dataset={dataset}
            busy={busy}
            onRun={handleRunAudit}
          />
        </div>
      </div>

      {error && (
        <div className="g-card border-bad/30 bg-red-50/60 text-bad px-5 py-4">
          {error}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Page header                                                                */
/* -------------------------------------------------------------------------- */

function PageHeading({ eyebrow, title, subtitle }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-[0.14em] text-accent font-medium">
        {eyebrow}
      </div>
      <h1 className="mt-1 text-3xl font-medium text-ink tracking-tight">
        {title}
      </h1>
      <p className="mt-2 max-w-2xl text-ink-muted leading-relaxed">{subtitle}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* AI Health summary strip                                                    */
/* -------------------------------------------------------------------------- */

function SummaryStrip({ dataset }) {
  const stats = [
    { label: "Datasets analyzed", value: dataset ? "1" : "0" },
    { label: "Rows ingested", value: dataset ? dataset.rows.toLocaleString() : "—" },
    { label: "Columns detected", value: dataset ? dataset.columns.length : "—" },
    {
      label: "Protected attrs",
      value: dataset
        ? dataset.suspected_protected_attributes.length || "0"
        : "—",
    },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {stats.map((s) => (
        <div key={s.label} className="g-card px-5 py-4">
          <div className="text-xs uppercase tracking-wider text-ink-subtle">
            {s.label}
          </div>
          <div className="mt-2 text-2xl font-medium text-ink tabular-nums">
            {s.value}
          </div>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Drag-and-drop zone                                                         */
/* -------------------------------------------------------------------------- */

function Dropzone({ busy, onFile }) {
  const inputRef = useRef(null);
  const [hover, setHover] = useState(false);

  const onDrop = (e) => {
    e.preventDefault();
    setHover(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setHover(true);
      }}
      onDragLeave={() => setHover(false)}
      onDrop={onDrop}
      className={[
        "g-card relative overflow-hidden transition",
        "px-8 py-12 text-center",
        hover ? "border-accent ring-2 ring-accent/20" : "",
      ].join(" ")}
    >
      <div className="mx-auto h-14 w-14 rounded-2xl bg-accent-soft grid place-items-center">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 16V4m0 0-4 4m4-4 4 4M5 20h14"
            stroke="#1a73e8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <h3 className="mt-5 text-lg font-medium text-ink">
        Drop a dataset here
      </h3>
      <p className="mt-1 text-sm text-ink-muted">
        CSV or JSON · up to 200&nbsp;MB · stays in your environment
      </p>

      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          className="g-btn-primary"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? "Uploading…" : "Browse files"}
        </button>
        <button className="g-btn-ghost" disabled={busy}>
          Use sample dataset
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.json,application/json,text/csv"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Configure & run                                                            */
/* -------------------------------------------------------------------------- */

function AuditPanel({ dataset, busy, onRun }) {
  const [outcome, setOutcome] = useState("");
  const [protectedAttrs, setProtectedAttrs] = useState([]);

  // Auto-populate from the upload response so the user sees something useful
  // immediately — Google products reward the first second.
  if (dataset && !outcome && dataset.columns?.length) {
    setOutcome(dataset.columns[dataset.columns.length - 1]);
    setProtectedAttrs(dataset.suspected_protected_attributes || []);
  }

  const ready = dataset && outcome && protectedAttrs.length > 0;

  return (
    <div className="g-card p-6 h-full flex flex-col">
      <div className="text-xs uppercase tracking-wider text-ink-subtle">
        Configure audit
      </div>
      <h3 className="mt-1 text-lg font-medium text-ink">Pick what to measure</h3>

      <div className="mt-5 space-y-5 flex-1">
        <Field label="Outcome column">
          <select
            disabled={!dataset}
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            className="w-full rounded-xl border border-black/10 bg-surface px-3 py-2.5 text-sm
                       focus:border-accent disabled:bg-surface-variant disabled:text-ink-subtle"
          >
            <option value="">Select a column…</option>
            {dataset?.columns?.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Protected attributes">
          <div className="flex flex-wrap gap-2">
            {(dataset?.columns || []).map((c) => {
              const on = protectedAttrs.includes(c);
              return (
                <button
                  key={c}
                  onClick={() =>
                    setProtectedAttrs((prev) =>
                      on ? prev.filter((x) => x !== c) : [...prev, c]
                    )
                  }
                  className={[
                    "g-pill border",
                    on
                      ? "bg-accent-soft text-accent border-accent/30"
                      : "bg-surface text-ink-muted border-black/10 hover:bg-surface-variant",
                  ].join(" ")}
                >
                  {c}
                </button>
              );
            })}
            {!dataset && (
              <span className="text-sm text-ink-subtle">
                Upload a dataset to choose attributes.
              </span>
            )}
          </div>
        </Field>
      </div>

      <button
        onClick={() =>
          onRun({ outcomeColumn: outcome, protectedAttrs })
        }
        disabled={!ready || busy}
        className={[
          "g-btn-primary mt-6 w-full",
          (!ready || busy) && "opacity-50 cursor-not-allowed",
        ].join(" ")}
      >
        {busy ? "Analyzing…" : "Run fairness audit"}
      </button>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <div className="text-xs font-medium text-ink-muted mb-1.5">{label}</div>
      {children}
    </label>
  );
}

import { useState } from "react";
import Dashboard from "./components/Dashboard.jsx";
import BiasReport from "./components/BiasReport.jsx";

/**
 * App
 * ----
 * Top-level shell for Unbiased AI Decision.
 *
 * Layout follows Google's flagship product conventions:
 *   - A slim, sticky top app bar with product mark and primary actions
 *   - A constrained content column on a soft surface background
 *   - Lightweight in-app navigation between Dashboard and Report views
 *
 * State is intentionally lifted here so a freshly uploaded dataset on the
 * Dashboard immediately powers the Report view.
 */
export default function App() {
  const [view, setView] = useState("dashboard"); // "dashboard" | "report"
  const [activeReport, setActiveReport] = useState(null);

  return (
    <div className="min-h-full flex flex-col">
      <TopAppBar view={view} onChangeView={setView} hasReport={!!activeReport} />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-6 py-10">
          {view === "dashboard" ? (
            <Dashboard
              onReportReady={(report) => {
                setActiveReport(report);
                setView("report");
              }}
            />
          ) : (
            <BiasReport report={activeReport} onBack={() => setView("dashboard")} />
          )}
        </div>
      </main>

      <footer className="border-t border-black/5 bg-surface">
        <div className="mx-auto max-w-7xl px-6 py-4 text-xs text-ink-subtle flex justify-between">
          <span>Unbiased AI Decision · v0.1</span>
          <span>Responsible AI · Built for clarity</span>
        </div>
      </footer>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Top App Bar                                                                */
/* -------------------------------------------------------------------------- */

function TopAppBar({ view, onChangeView, hasReport }) {
  return (
    <header className="sticky top-0 z-20 bg-surface/85 backdrop-blur border-b border-black/5">
      <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Logo />
          <div className="leading-tight">
            <div className="text-sm font-medium text-ink">
              Unbiased AI Decision
            </div>
            <div className="text-[11px] uppercase tracking-wider text-ink-subtle">
              Responsible AI Console
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-1">
          <NavTab
            label="Dashboard"
            active={view === "dashboard"}
            onClick={() => onChangeView("dashboard")}
          />
          <NavTab
            label="Bias Report"
            active={view === "report"}
            disabled={!hasReport}
            onClick={() => hasReport && onChangeView("report")}
          />
          <button className="g-btn-ghost ml-2">Docs</button>
          <button className="g-btn-primary ml-1">New audit</button>
        </nav>
      </div>
    </header>
  );
}

function NavTab({ label, active, disabled, onClick }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={[
        "px-4 h-9 text-sm rounded-full transition",
        active
          ? "bg-accent-soft text-accent font-medium"
          : "text-ink-muted hover:bg-surface-variant",
        disabled ? "opacity-40 cursor-not-allowed" : "",
      ].join(" ")}
    >
      {label}
    </button>
  );
}

function Logo() {
  // A small, deliberate mark — concentric arcs suggesting "balance".
  return (
    <div className="h-9 w-9 rounded-xl bg-accent-soft grid place-items-center">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="#1a73e8" strokeWidth="2" />
        <path d="M3 12 H21" stroke="#1a73e8" strokeWidth="2" />
        <circle cx="12" cy="12" r="3" fill="#1a73e8" />
      </svg>
    </div>
  );
}

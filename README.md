# Unbiased AI Decision

> A clear, accessible web tool for inspecting datasets and AI models for hidden unfairness, with measurable metrics and actionable mitigation guidance.

---

## Overview

**Unbiased AI Decision** lets organizations upload tabular datasets (and, in future iterations, model artifacts) and receive a transparent fairness audit. It surfaces *where* bias lives in the data, *how severe* it is across protected attributes (gender, race, age, etc.), and *what to do about it* — in plain, non-technical language.

The product is designed for ML practitioners, compliance teams, and product managers who need a shared source of truth about model fairness before a system reaches production.

## Architecture

The codebase is split cleanly into two independently deployable services connected over a typed HTTP contract.

```
┌──────────────────────────┐        JSON / multipart        ┌──────────────────────────┐
│  Frontend (React + Vite) │ ─────────────────────────────► │  Backend (FastAPI)       │
│  - Dashboard             │ ◄───────────────────────────── │  - Upload endpoints      │
│  - Bias Report           │        Fairness reports         │  - Bias detection svc   │
│  - Material-You theming  │                                 │  - Mitigation engine    │
└──────────────────────────┘                                 └──────────────────────────┘
```

- **Backend (`backend/`)** — A lightweight FastAPI service. The `api/` layer handles transport (uploads, validation, response shaping) and the `services/` layer holds pure, testable fairness logic. Computation is intentionally isolated so it can be swapped for a heavier engine (AIF360, Fairlearn) without touching the API surface.
- **Frontend (`frontend/`)** — A React + Vite SPA styled with Tailwind CSS. The visual language follows Google's flagship product design: minimalist surfaces, restrained accent color, generous whitespace, and clear data visualization. Components are deliberately small and composable.

## Core Features (MVP)

| Feature                       | Description                                                                                       |
|-------------------------------|---------------------------------------------------------------------------------------------------|
| **Dataset Upload**            | Drag-and-drop CSV or JSON. The dashboard shows row count, columns detected, and protected attrs. |
| **Bias Detection Metrics**    | Demographic Parity, Disparate Impact (the 80% rule), Equal Opportunity, Statistical Parity Diff. |
| **Severity Flags**            | Each protected feature is tagged `Healthy`, `Watch`, or `Critical` with thresholds you can tune. |
| **Actionable Mitigation**     | Plain-language fixes (resampling, reweighing, threshold adjustment) with expected impact.        |
| **Audit Summary**             | A single "AI Health Score" rolls up the per-feature metrics for executive review.                |

## Folder Structure

```
unbiased-ai-decision/
├── README.md
├── backend/
│   ├── main.py                    # FastAPI entry point, CORS, app wiring
│   ├── requirements.txt
│   ├── api/
│   │   ├── __init__.py
│   │   └── routes.py              # Upload + analyze endpoints
│   └── services/
│       ├── __init__.py
│       └── bias_detector.py       # Fairness metric computations
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    └── src/
        ├── main.jsx
        ├── index.css              # Tailwind + Material-You tokens
        ├── App.jsx                # Top nav + routed content area
        └── components/
            ├── Dashboard.jsx      # Drag-and-drop + AI health summary
            └── BiasReport.jsx     # Metric charts + actionable alerts
```

## Getting Started

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8081
```

The API will be live at `http://localhost:8081`. Interactive docs at `http://localhost:8081/docs`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The app will be live at `http://localhost:5173`. It expects the backend at `http://localhost:8081` (configurable in `src/components/Dashboard.jsx`).

### Quick smoke test

1. Start both services.
2. Drop a CSV with at least one categorical "protected" column (e.g. `gender`) and one binary outcome column (e.g. `hired`).
3. Open the report — you should see metrics computed per protected group and at least one mitigation suggestion.

## What's Mocked vs. Real

The bias-detection service ships with **deterministic mock computations** that mirror the shape of real fairness metrics. They are real Python functions — not random — so the frontend integrates against a stable contract. Swap the internals of `services/bias_detector.py` for AIF360 / Fairlearn calls when ready; the API surface will not need to change.

## License

MIT.

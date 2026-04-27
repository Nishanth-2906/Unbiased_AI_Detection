"""
HTTP routes for dataset upload and bias analysis.

The router is intentionally thin: parse the request, hand off to the
`bias_detector` service, and shape the response. No fairness logic
lives in this file.
"""

from __future__ import annotations

import io
import json
import uuid
from typing import Any

import pandas as pd
from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from fastapi.encoders import jsonable_encoder

from services import bias_detector

router = APIRouter(tags=["analysis"])

# In-memory dataset registry. Replace with object storage + a real DB
# (e.g. Postgres + S3) when graduating past the MVP.
_DATASETS: dict[str, pd.DataFrame] = {}


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #

def _load_dataframe(file: UploadFile, raw: bytes) -> pd.DataFrame:
    """Parse an uploaded CSV or JSON file into a pandas DataFrame."""
    name = (file.filename or "").lower()
    try:
        if name.endswith(".csv") or file.content_type == "text/csv":
            return pd.read_csv(io.BytesIO(raw))
        if name.endswith(".json") or file.content_type == "application/json":
            payload = json.loads(raw.decode("utf-8"))
            return pd.DataFrame(payload)
    except Exception as exc:  # pragma: no cover - defensive
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not parse uploaded file: {exc}",
        ) from exc

    raise HTTPException(
        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        detail="Only CSV and JSON datasets are supported.",
    )


# --------------------------------------------------------------------------- #
# Endpoints
# --------------------------------------------------------------------------- #

@router.post("/datasets", status_code=status.HTTP_201_CREATED)
async def upload_dataset(file: UploadFile = File(...)) -> dict[str, Any]:
    """
    Upload a dataset (CSV or JSON) for later analysis.

    Returns a `dataset_id` that the client uses to trigger analysis.
    """
    raw = await file.read()
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    df = _load_dataframe(file, raw)
    dataset_id = uuid.uuid4().hex
    _DATASETS[dataset_id] = df

    return {
        "dataset_id": dataset_id,
        "filename": file.filename,
        "rows": int(len(df)),
        "columns": list(df.columns),
        "suspected_protected_attributes": bias_detector.detect_protected_attributes(df),
    }


@router.post("/analyze")
async def analyze_dataset(
    dataset_id: str = Form(...),
    outcome_column: str = Form(...),
    protected_attributes: str = Form(...),  # JSON-encoded list[str]
    privileged_values: str | None = Form(default=None),  # JSON dict[str, Any]
) -> dict[str, Any]:
    """
    Run the fairness audit for a previously uploaded dataset.

    `protected_attributes` is a JSON array of column names.
    `privileged_values` is an optional JSON object mapping each protected
    attribute to the value considered privileged (e.g. {"gender": "male"}).
    """
    df = _DATASETS.get(dataset_id)
    if df is None:
        raise HTTPException(status_code=404, detail="Unknown dataset_id.")

    try:
        attrs: list[str] = json.loads(protected_attributes)
        privileged: dict[str, Any] = (
            json.loads(privileged_values) if privileged_values else {}
        )
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail=f"Malformed JSON: {exc}") from exc

    report = bias_detector.run_full_audit(
        df=df,
        outcome_column=outcome_column,
        protected_attributes=attrs,
        privileged_values=privileged,
    )
    return jsonable_encoder(report)


@router.get("/datasets/{dataset_id}/preview")
def preview_dataset(dataset_id: str, limit: int = 10) -> dict[str, Any]:
    """Return the first N rows so the UI can show a sanity-check table."""
    df = _DATASETS.get(dataset_id)
    if df is None:
        raise HTTPException(status_code=404, detail="Unknown dataset_id.")
    return jsonable_encoder({
        "dataset_id": dataset_id,
        "rows": df.head(limit).to_dict(orient="records"),
    })

import os
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session
from .database import Prediction, engine, init_db, session
from .inference import Models
from .schemas import CropInput, RegionalCropInput, YieldInput

@asynccontextmanager
async def lifespan(app):
    models_folder = Path(__file__).resolve().parents[1] / "models"
    try:
        app.state.models = Models(models_folder)
    except FileNotFoundError as error:
        missing = Path(error.filename).name
        raise RuntimeError(
            f"Backend model bundle is incomplete. Missing {missing}. Place a complete "
            "Colab export or the original model bundle in backend/models."
        ) from error
    try:
        init_db()
        yield
    finally:
        engine.dispose()

app = FastAPI(title="Fieldbook Agriculture API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[os.getenv("FRONTEND_ORIGIN","http://localhost:5173")],
                   allow_methods=["GET","POST"], allow_headers=["Content-Type"])

@app.get("/health")
def health():
    return {
        "status": "ready",
        "colab_checks": "passed" if app.state.models.has_colab_reference else "unavailable",
    }

@app.get("/options")
def options():
    meta = app.state.models.meta
    return {
        "choices": meta["choices"],
        "years": meta["years"],
        "examples": {k: meta[k]["example"] for k in ("crop_recommendation", "crop_yield")},
        "regional_crop": app.state.models.regional_options,
    }

def persist_prediction(db, kind, inputs, result):
    record = Prediction(kind=kind, inputs=inputs, result=result)
    db.add(record)
    db.flush()
    prediction_id = record.id
    db.commit()
    return {"id": prediction_id, **result}


def run_prediction(kind, body, db):
    values = body.model_dump()
    models = app.state.models
    if kind == "crop_yield":
        for col, choices in models.meta["choices"].items():
            if values[col] not in choices:
                raise HTTPException(422, f"Select a supported {col}.")
    try:
        answer = models.predict(kind, values)
    except ValueError as error:
        raise HTTPException(422, str(error))
    result = {"value": answer}
    if kind == "crop_yield":
        years = models.meta["years"]
        result["outside_training_years"] = None if years is None else not years[0] <= body.year <= years[1]
    return persist_prediction(db, kind, values, result)

@app.post("/crop")
def crop(body: CropInput, db: Session = Depends(session)):
    return run_prediction("crop_recommendation", body, db)

@app.post("/recommend-crops")
def recommend_crops(body: RegionalCropInput, db: Session = Depends(session)):
    """Recommend up to three crops from state, district, soil_type, and season using the KNN model."""
    values = body.model_dump()
    models = app.state.models
    opts = models.regional_options
    if values["state"] not in models.regional_lookup:
        raise HTTPException(422, "Select a supported state.")
    if values["district"] not in models.regional_lookup[values["state"]]:
        raise HTTPException(422, "Select a supported district for the chosen state.")
    if values["soil_type"] not in opts["soil_types"]:
        raise HTTPException(422, "Select a supported soil type.")
    if values["season"] not in opts["seasons"]:
        raise HTTPException(422, "Select a supported growing season.")
    try:
        result = models.predict_regional_crops(values)
    except ValueError as error:
        raise HTTPException(422, str(error))
    return persist_prediction(db, "regional_crop_recommendation", values, result)

@app.post("/yield")
def crop_yield(body: YieldInput, db: Session = Depends(session)):
    return run_prediction("crop_yield", body, db)

@app.get("/history")
def history(db: Session = Depends(session)):
    rows = db.scalars(select(Prediction).order_by(Prediction.id.desc()).limit(100))
    return [{"id": p.id, "kind": p.kind, "inputs": p.inputs,
             "result": p.result, "utc": p.created.strftime("%Y-%m-%d %H:%M UTC")} for p in rows]

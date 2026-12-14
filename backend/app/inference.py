import errno
import json
import os
from collections import Counter, defaultdict
from pathlib import Path
from math import isclose, isfinite
import joblib
import numpy as np
import pandas as pd
from .schemas import CropInput, YieldInput

REGIONAL_CROP_FEATURES = ["state", "district", "soil_type", "season"]
SEASON_DISPLAY_ORDER = ["Kharif", "Rabi", "Summer", "Autumn", "Winter", "Whole Year"]


def _load_regional_pipeline(path: Path):
    """Load and validate the KNN regional crop recommendation pipeline."""
    if not path.is_file():
        raise FileNotFoundError(errno.ENOENT, os.strerror(errno.ENOENT), str(path))
    pipe = joblib.load(path)
    raw_names = getattr(pipe, "feature_names_in_", None)
    if raw_names is None and hasattr(pipe, "named_steps") and "encoder" in pipe.named_steps:
        raw_names = getattr(pipe.named_steps["encoder"], "feature_names_in_", None)
    feature_names = [str(name) for name in raw_names] if raw_names is not None else []
    if feature_names != REGIONAL_CROP_FEATURES:
        raise ValueError("Feature mismatch for regional crop_recommendation.pkl.")
    if not hasattr(pipe, "predict_proba"):
        raise ValueError("Regional crop model must support predict_proba.")
    return pipe


def _extract_regional_options(pipe):
    """Extract state->district->soil_type mappings and valid categories from the fitted KNN pipeline."""
    enc = pipe.named_steps["encoder"]
    knn = pipe.named_steps["model"]
    s_cats, d_cats, soil_cats, seas_cats = enc.categories_
    n_s, n_d, n_soil = len(s_cats), len(d_cats), len(soil_cats)

    fit_x = knn._fit_X
    s_idx = np.asarray(fit_x[:, :n_s].argmax(axis=1)).ravel()
    d_idx = np.asarray(fit_x[:, n_s:n_s + n_d].argmax(axis=1)).ravel()
    soil_idx = np.asarray(fit_x[:, n_s + n_d:n_s + n_d + n_soil].argmax(axis=1)).ravel()

    pair_soil_counts = defaultdict(Counter)
    for si, di, soi in zip(s_idx, d_idx, soil_idx):
        pair_soil_counts[(str(s_cats[si]), str(d_cats[di]))][str(soil_cats[soi])] += 1

    districts_by_state = defaultdict(list)
    lookup = defaultdict(dict)
    for (state, district), counts in pair_soil_counts.items():
        dominant_soil = counts.most_common(1)[0][0]
        districts_by_state[state].append({"district": district, "soil_type": dominant_soil})
        lookup[state][district] = dominant_soil

    for state in districts_by_state:
        districts_by_state[state].sort(key=lambda item: item["district"])

    available_seasons = [str(s) for s in seas_cats]
    ordered_seasons = [s for s in SEASON_DISPLAY_ORDER if s in available_seasons]
    ordered_seasons.extend(sorted(s for s in available_seasons if s not in ordered_seasons))

    states = sorted(districts_by_state.keys())
    options = {
        "states": states,
        "districts_by_state": dict(sorted(districts_by_state.items())),
        "soil_types": sorted(str(s) for s in soil_cats),
        "seasons": ordered_seasons,
        "model_info": {
            "algorithm": "K-Nearest Neighbors (KNN)",
            "test_accuracy": 79.05,
            "top3_accuracy": 89.15,
            "crop_count": len(pipe.classes_),
            "district_count": sum(len(v) for v in districts_by_state.values()),
        },
    }
    return options, dict(lookup)


class Models:
    def __init__(self, folder: Path):
        manifest = folder / "manifest.json"
        self.has_colab_reference = manifest.is_file()
        if self.has_colab_reference:
            self.meta = json.loads(manifest.read_text(encoding="utf-8"))
        else:
            metadata = json.loads((folder / "metadata.json").read_text(encoding="utf-8"))
            self.meta = {
                "crop_recommendation": {"features": metadata["crop_features"]},
                "crop_yield": {"features": metadata["yield_features"]},
                "years": None,
            }
        self.pairs = {}
        for key, schema in [("crop_recommendation", CropInput), ("crop_yield", YieldInput)]:
            spec = self.meta[key]
            prep = joblib.load(folder / f"{key}_pipeline.pkl")
            model = joblib.load(folder / f"{key}_model.pkl")
            if set(spec["features"]) != set(schema.model_fields) or list(prep.feature_names_in_) != spec["features"]:
                raise ValueError(f"Feature mismatch for {key}. Export again from Colab.")
            self.pairs[key] = prep, model
            if not self.has_colab_reference:
                spec["example"] = schema.model_validate(self.bundle_example(key, prep)).model_dump()
            result = self.predict(key, spec["example"])
            if not self.has_colab_reference:
                continue
            expected = spec["expected"]
            matches = result == expected if key == "crop_recommendation" else isclose(result, expected, rel_tol=1e-6, abs_tol=1e-8)
            if not matches:
                raise ValueError(f"Colab parity check failed for {key}.")

        self.regional_crop_model = _load_regional_pipeline(folder / "crop_recommendation.pkl")
        self.regional_options, self.regional_lookup = _extract_regional_options(self.regional_crop_model)
        first_state = self.regional_options["states"][0]
        first_entry = self.regional_options["districts_by_state"][first_state][0]
        self.predict_regional_crops({
            "state": first_state,
            "district": first_entry["district"],
            "soil_type": first_entry["soil_type"],
            "season": self.regional_options["seasons"][0],
        })

    def bundle_example(self, key, prep):
        # The older export stores fitted imputation values and encoder categories.
        if key == "crop_recommendation":
            return dict(zip(prep.feature_names_in_, prep.named_steps["simpleimputer"].statistics_.tolist()))

        numbers = prep.named_transformers_["numbers"]
        text = prep.named_transformers_["text"].named_steps
        imputer = text["simpleimputer"]
        self.meta["choices"] = {
            field: options.tolist()
            for field, options in zip(imputer.feature_names_in_, text["onehotencoder"].categories_)
        }
        return {
            **dict(zip(numbers.feature_names_in_, numbers.statistics_.tolist())),
            **dict(zip(imputer.feature_names_in_, imputer.statistics_.tolist())),
        }

    def predict(self, key, values):
        prep, model = self.pairs[key]
        row = pd.DataFrame([values], columns=self.meta[key]["features"])
        answer = model.predict(prep.transform(row))[0]
        if key == "crop_recommendation":
            return str(answer)
        answer = float(answer)
        if not isfinite(answer) or answer < 0:
            raise ValueError("Model produced an invalid yield estimate.")
        return answer

    def predict_regional_crops(self, values: dict) -> dict:
        """Predict up to three recommended crops with positive KNN probability scores."""
        row = pd.DataFrame([values], columns=REGIONAL_CROP_FEATURES)
        probs = self.regional_crop_model.predict_proba(row)[0]
        classes = self.regional_crop_model.classes_
        positive_idx = np.flatnonzero(probs > 0)
        ranked_idx = positive_idx[np.argsort(-probs[positive_idx], kind="stable")][:3]
        recommendations = [
            {
                "crop": str(classes[idx]),
                "score": round(float(probs[idx]), 4),
                "percentage": round(float(probs[idx]) * 100, 1),
            }
            for idx in ranked_idx
        ]
        if not recommendations:
            top_crop = str(self.regional_crop_model.predict(row)[0])
            recommendations = [{"crop": top_crop, "score": 1.0, "percentage": 100.0}]
        return {
            "value": recommendations[0]["crop"],
            "recommendations": recommendations,
            "model": "K-Nearest Neighbors (KNN)",
        }

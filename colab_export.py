# Paste into a new cell in the SAME Colab session after training both winners.
from pathlib import Path
from importlib.metadata import version
import json, platform, shutil, joblib
from google.colab import files

folder = Path("agriculture_export")
folder.mkdir(exist_ok=True)
manifest = {"python": platform.python_version()}
for key, winner, inputs in [
    ("crop_recommendation", best_crop, Xc_test),
    ("crop_yield", best_yield, Xy_test),
]:
    joblib.dump(winner.named_steps["prep"], folder / f"{key}_pipeline.pkl")
    joblib.dump(winner.named_steps["model"], folder / f"{key}_model.pkl")
    row = inputs.dropna().iloc[[0]]
    example = json.loads(row.to_json(orient="records", double_precision=15))[0]
    prediction = winner.predict(row)[0]
    manifest[key] = {
        "features": inputs.columns.tolist(), "example": example,
        "expected": str(prediction) if key == "crop_recommendation" else float(prediction)
    }

manifest["choices"] = {
    col: sorted(Xy_train[col].dropna().unique().tolist())
    for col in ["state", "crop", "season"]
}
manifest["years"] = [int(Xy_train.year.min()), int(Xy_train.year.max())]
(folder / "manifest.json").write_text(json.dumps(manifest, indent=2))
packages = ["numpy", "pandas", "scipy", "scikit-learn", "joblib"]
(folder / "ml-requirements.txt").write_text(
    "\n".join(f"{p}=={version(p)}" for p in packages) + "\n"
)
print("Use this Python version locally:", manifest["python"])
files.download(shutil.make_archive("agriculture_export", "zip", folder))

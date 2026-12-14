# Fieldbook · Smart Agriculture

Fieldbook offers regional crop recommendations, crop predictions from soil and weather measurements, and crop yield estimates. All three tools save their inputs and results to the same prediction history.

The included `backend/models` bundle contains the trained objects, `metadata.json`, and `requirements.txt`. With this bundle, go directly to step 3.

## 1. Export from the existing Colab session (optional)

Open colab_export.py in this folder. Copy its contents into one new cell below your training cells and run it. It uses best_crop, best_yield, Xc_test, Xy_test and Xy_train from your notebook. It saves the four trained objects, exact ML dependency versions and a manifest with two reference predictions. Record the printed Python version. If a variable is missing after a runtime reset, restore the notebook state first. Do not run this cell as a local Python script.

## 2. Install a new Colab export (optional)

Extract the contents of your Colab ZIP directly into `backend/models`. You should see `manifest.json`, `ml-requirements.txt`, and the four model and preprocessor files. Keep `crop_recommendation.pkl` from the included bundle alongside them. The regional tool uses this separate pipeline. Use only your own trusted model files.

## 3. Run the FastAPI backend first

Open a PowerShell terminal in the project root. The included bundle was verified on Python 3.12 with its pinned dependencies. For a new Colab export, use the Python major and minor printed by Colab and the dependency file shipped with that export.

~~~powershell
cd backend
py -3.12 -m venv .venv
$modelRequirements = if (Test-Path models/manifest.json) { "models/ml-requirements.txt" } else { "models/requirements.txt" }
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r $modelRequirements
.\.venv\Scripts\python.exe setup.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
~~~

setup.py writes backend/.env from backend/.env.example on first use. Start locally with the default SQLite database. To use Neon PostgreSQL, set DATABASE_URL in backend/.env to your Neon PostgreSQL connection string with sslmode=require, then restart the backend. The app creates its tables on startup. A new database starts empty. Store credentials only in backend/.env.

Visit http://127.0.0.1:8000/health and check for `"status":"ready"`. On startup the API loads both model/preprocessor pairs, verifies feature names, and runs an example through each model. With a Colab manifest, it checks both results against the exported reference values and reports `"colab_checks":"passed"`. The included bundle uses example values and dropdown choices from its fitted preprocessors and reports `"colab_checks":"unavailable"`. Training year notices are available when the manifest supplies the year range.

## 4. Try the backend before starting React

Open http://127.0.0.1:8000/docs. For each endpoint choose Try it out and then Execute.

1. GET /options. Copy `examples.crop_recommendation` or `examples.crop_yield`. For a regional recommendation, use `regional_crop` to choose a matching state and district, their default soil type, and a season.
2. POST /crop, /yield, or /recommend-crops. Paste the corresponding inputs as the JSON body.
3. GET /history. Compare the saved inputs and result with your request.

## 5. Run React in a second terminal

Use Node.js 22.12+ or Node 24. Leave the API running. Open a second PowerShell terminal at the project root.

~~~powershell
cd frontend
npm.cmd ci
npm.cmd run dev
~~~

Open http://localhost:5173. The frontend is configured for the API at http://127.0.0.1:8000. For a different API address set VITE_API_URL in frontend/.env and restart Vite. FRONTEND_ORIGIN in backend/.env must match the exact browser origin. Restart FastAPI after editing that setting.

## 6. Use the app

1. From Overview, select **Recommend crops**. Use **Try sample location** to fill in an example, then select **Get crop recommendations**.
2. To use measurements, open **Crop tools** and select **Soil lab & weather**. Use **Use example values** to see the expected input format.
3. For a yield estimate, use the same geographic scope and scale as the training data. Fertilizer and pesticide fields expect regional totals. A year outside the training range triggers a notice when the range is available.
4. Open History to expand any of the latest 100 predictions and see its inputs.

## 7. Read the code in order

| File | What to learn |
|---|---|
| backend/app/schemas.py | Pydantic validates the three request bodies before inference |
| backend/app/inference.py | Load the trained models, validate features, and run predictions |
| backend/app/database.py | Prediction table setup and legacy schema migration |
| backend/app/main.py | API routes for options, predictions, and history |
| frontend/src/api.js | Axios sends JSON and reports FastAPI validation errors |
| frontend/src/main.jsx | Overview, navigation, and prediction history |
| frontend/src/RegionalCropRecommendation.jsx | Select a location, soil type, and planting season |
| frontend/src/Prediction.jsx | Render model inputs and display a saved prediction |

## First-run troubleshooting

| Symptom | Check |
|---|---|
| Backend model bundle is incomplete | Put all five model and preprocessor files and either manifest.json or metadata.json directly in backend/models |
| scikit-learn load warning, import error or parity failure | Compare Python and package versions with Colab and export all six files together |
| Network Error | Open /health, verify both servers are running, and use localhost:5173 for React |
| 422 response | Read the field error. Check pH, humidity, positive area and dropdown values |
| Unexpected yield magnitude | Compare the identical inputs with Colab first, then inspect units and crop-specific errors |

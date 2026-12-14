import React, {useEffect, useState} from "react";
import {createRoot} from "react-dom/client";
import {api, errorMessage} from "./api";
import Prediction from "./Prediction";
import PredictionResult from "./PredictionResult";
import RegionalCropRecommendation from "./RegionalCropRecommendation";
import RegionalCropResult from "./RegionalCropResult";
import {fieldLabel, formatCropName, formatResult, formatStateName} from "./predictionDetails";
import "./style.css";

const tabs = [
  {id: "home", label: "Overview"},
  {id: "crop", label: "Crop tools"},
  {id: "yield", label: "Yield estimate"},
  {id: "history", label: "History"}
];

const tools = [
  {id: "crop", label: "Recommend crops", action: "Find crops", mark: "location", description: "Find up to three crops suited to your district, soil type, and planting season."},
  {id: "advanced", label: "Analyze soil & weather", action: "Use soil readings", mark: "soil", description: "Use soil test readings and local weather to get a crop recommendation."},
  {id: "yield", label: "Estimate yield", action: "Estimate harvest", mark: "yield", description: "Estimate harvest per hectare using your crop, region, and growing conditions."}
];

function formatHistoryDate(value) {
  const date = new Date(value.replace(" ", "T").replace(" UTC", ":00Z"));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {dateStyle: "medium", timeStyle: "short"});
}

function formatHistorySummary(kind, result) {
  if (kind === "regional_crop_recommendation") {
    const recs = result.recommendations ?? [];
    if (recs.length === 0) return result.value;
    const top = recs[0];
    const pct = Number.isInteger(top.percentage) ? `${top.percentage}%` : `${top.percentage.toFixed(1)}%`;
    const extra = recs.length > 1 ? ` · +${recs.length - 1} more` : "";
    return `${formatCropName(top.crop)} (${pct})${extra}`;
  }
  return formatResult(kind === "crop_yield" ? "yield" : "crop", result.value);
}

function formatHistoryInputValue(key, value) {
  if (key === "state" && typeof value === "string" && value === value.toUpperCase()) {
    return formatStateName(value);
  }
  return value;
}

function App() {
  const [options, setOptions] = useState(null);
  const [history, setHistory] = useState(null);
  const [tab, setTab] = useState("home");
  const [optionsError, setOptionsError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const currentSection = tab === "advanced" ? "crop" : tab;

  function openPage(nextTab) {
    if (nextTab === tab) return;
    setTab(nextTab);
    requestAnimationFrame(() => {
      document.getElementById("content").focus({preventScroll: true});
      window.scrollTo(0, 0);
    });
  }

  async function loadOptions() {
    setOptionsError("");
    try {
      const {data} = await api.get("/options");
      setOptions(data);
    } catch (error) {
      setOptionsError(errorMessage(error));
    }
  }

  async function refreshHistory() {
    setHistoryError("");
    try {
      const {data} = await api.get("/history");
      setHistory(data);
    } catch (error) {
      setHistoryError(errorMessage(error));
    }
  }

  useEffect(() => {
    loadOptions();
    refreshHistory();
  }, []);

  return <>
    <a className="skip-link" href="#content">Skip to content</a>
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={() => openPage("home")}><span className="brand-mark" aria-hidden="true" />Fieldbook</button>
        <nav aria-label="Main navigation">{tabs.map(({id, label}) =>
          <button aria-current={id === currentSection ? "page" : undefined} key={id} onClick={() => openPage(id)}>
            {label}
          </button>)}
        </nav>
      </div>
    </header>
    <main id="content" className={tab === "home" ? "dashboard" : "workspace"} tabIndex={-1}>
    {tab === "home" && <>
      <section className="home-intro">
        <div className="hero-copy">
          <h1>Plan your next planting season</h1>
          <p>Explore crops for your growing conditions and estimate your harvest with Fieldbook’s prediction tools.</p>
          <button onClick={() => openPage("crop")}>Find suitable crops <span aria-hidden="true">→</span></button>
        </div>
        <div className="hero-image" aria-hidden="true" />
      </section>
      <section className="home-tools" aria-labelledby="tools-heading">
        <h2 id="tools-heading">Planning tools</h2>
        <div className="home-grid">
          {tools.map(({id, label, action, mark, description}) => <article className="card home-card" key={id}>
            <span className={`tool-mark ${mark}`} aria-hidden="true" />
            <h3>{label}</h3>
            <p>{description}</p>
            <button className="tool-action" onClick={() => openPage(id)}>{action} <span aria-hidden="true">→</span></button>
          </article>)}
        </div>
      </section>
    </>}

    {currentSection === "crop" && <nav className="mode-bar" aria-label="Crop tools">
      <button type="button" aria-current={tab === "crop" ? "page" : undefined} onClick={() => openPage("crop")}>
        Location &amp; season
      </button>
      <button type="button" aria-current={tab === "advanced" ? "page" : undefined} onClick={() => openPage("advanced")}>
        Soil lab &amp; weather
      </button>
    </nav>}
    {(currentSection === "crop" || tab === "yield") && (options ? (
      tab === "crop" ? <RegionalCropRecommendation options={options} onSaved={refreshHistory} /> :
        <Prediction key={tab} kind={tab === "advanced" ? "crop" : "yield"} options={options} onSaved={refreshHistory} />
    ) : optionsError ? <div className="card notice" role="alert">
      <p>{optionsError}</p><button onClick={loadOptions}>Try again</button>
    </div> : <p role="status">Loading the prediction form…</p>)}

    {tab === "history" && <>
      <div className="page-intro">
        <h1>Prediction history</h1>
        <p>Open a saved prediction to see what it means and review the values you entered.</p>
      </div>
      <section className="card">
        {historyError && <div className="notice" role="alert">
          <p>{historyError}</p><button onClick={refreshHistory}>Try again</button>
        </div>}
        {!history && !historyError && <p role="status">Loading saved predictions…</p>}
        {history?.length === 0 && !historyError && <div className="empty-state">
          <h2>No predictions yet</h2>
          <p>Run a prediction to save its result and inputs here.</p>
          <button onClick={() => openPage("crop")}>Find suitable crops</button>
        </div>}
        {history?.map(({id, kind, result, inputs, utc}) => {
          const isRegional = kind === "regional_crop_recommendation";
          const type = kind === "crop_yield" ? "yield" : "crop";
          const metaLabel = isRegional
            ? `Regional crop recommendation · ${inputs.district}, ${formatStateName(inputs.state)}`
            : type === "crop" ? "Advanced crop prediction" : "Yield estimate";
          return <details key={id}>
            <summary>
              <strong>{formatHistorySummary(kind, result)}</strong>
              <span className="history-meta">{metaLabel} · {formatHistoryDate(utc)}</span>
            </summary>
            <div className="result history-result">
              {isRegional ? (
                <RegionalCropResult answer={result} inputs={inputs} compact />
              ) : (
                <PredictionResult kind={type} answer={result} inputs={inputs} years={options?.years} />
              )}
            </div>
            <h3>Values entered</h3>
            <dl>{Object.entries(inputs).map(([key, value]) =>
              <div key={key}><dt>{fieldLabel(key)}</dt><dd>{formatHistoryInputValue(key, value)}</dd></div>)}</dl>
          </details>;
        })}
      </section>
    </>}
    </main>
  </>;
}

createRoot(document.getElementById("root")).render(<App />);

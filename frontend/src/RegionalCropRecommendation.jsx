import React, {useState} from "react";
import {api, errorMessage} from "./api";
import RegionalCropResult from "./RegionalCropResult";
import {
  formatStateName,
  SEASON_DETAILS,
  seasonFromDate,
  todayIsoDate
} from "./predictionDetails";

export default function RegionalCropRecommendation({options, onSaved}) {
  const regional = options.regional_crop;

  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [soilType, setSoilType] = useState("");
  const [selectedDate, setSelectedDate] = useState(todayIsoDate);
  const [manualOverride, setManualOverride] = useState(false);
  const [manualSeason, setManualSeason] = useState("");

  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const districtsForState = regional.districts_by_state[state] ?? [];
  const districtDefaultSoil = districtsForState.find(item => item.district === district)?.soil_type ?? "";
  const autoSeason = seasonFromDate(selectedDate);
  const effectiveSeason = manualOverride ? manualSeason : autoSeason;
  const soilCustomized = Boolean(district && districtDefaultSoil && soilType && soilType !== districtDefaultSoil);

  function resetOutcome() {
    setResult(null);
    setError("");
  }

  function handleStateChange(nextState) {
    setState(nextState);
    const list = nextState ? regional.districts_by_state[nextState] ?? [] : [];
    const onlyDistrict = list.length === 1 ? list[0] : undefined;
    setDistrict(onlyDistrict?.district ?? "");
    setSoilType(onlyDistrict?.soil_type ?? "");
    resetOutcome();
  }

  function handleDistrictChange(nextDistrict) {
    setDistrict(nextDistrict);
    const match = districtsForState.find(item => item.district === nextDistrict);
    setSoilType(match?.soil_type ?? "");
    resetOutcome();
  }

  function handleDateChange(nextDate) {
    setSelectedDate(nextDate);
    resetOutcome();
  }

  function handleOverrideToggle(checked) {
    setManualOverride(checked);
    if (checked) {
      setManualSeason(autoSeason || regional.seasons[0]);
    }
    resetOutcome();
  }

  function handleSeasonSelect(nextSeason) {
    setManualSeason(nextSeason);
    setManualOverride(true);
    resetOutcome();
  }

  function fillSample() {
    const sampleState = regional.states.includes("ODISHA") ? "ODISHA" : regional.states[0];
    const list = regional.districts_by_state[sampleState] ?? [];
    const preferred = list.find(d => d.district === "Dhenkanal") ?? list[0];
    const sampleDate = `${new Date().getFullYear()}-07-15`;
    setState(sampleState);
    setDistrict(preferred?.district ?? "");
    setSoilType(preferred?.soil_type ?? "");
    setSelectedDate(sampleDate);
    setManualOverride(false);
    resetOutcome();
  }

  async function submit(event) {
    event.preventDefault();
    if (!state || !district || !soilType || !effectiveSeason) {
      setError("Select your state, district, soil type, and date or agricultural season.");
      return;
    }

    const payload = {
      state,
      district,
      soil_type: soilType,
      season: effectiveSeason
    };

    setBusy(true);
    resetOutcome();
    try {
      const {data} = await api.post("/recommend-crops", payload);
      setResult({
        answer: data,
        inputs: payload,
        dateUsed: selectedDate,
        manualOverride
      });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const seasonMeta = SEASON_DETAILS[effectiveSeason];

  return <>
    <div className="page-intro">
      <h1>Recommend crops by region</h1>
      <p>
        Find up to three crop matches for your district, soil type, and planting season.
      </p>
    </div>

    <section className="card">
      <form onSubmit={submit} aria-busy={busy}>
        <fieldset className="form-fields" disabled={busy}>
          <div className="form-toolbar">
            <p>Pick your location and date. Soil type and season update automatically.</p>
            <button className="secondary" type="button" onClick={fillSample}>
              Try sample location
            </button>
          </div>

          <fieldset className="field-group">
            <legend>Location &amp; soil profile</legend>
            <div className="field-grid">
              <div>
                <label htmlFor="rc-state">State</label>
                <select
                  id="rc-state"
                  name="state"
                  required
                  value={state}
                  onChange={e => handleStateChange(e.target.value)}
                >
                  <option value="">Choose a state ({regional.states.length} available)</option>
                  {regional.states.map(s => (
                    <option key={s} value={s}>{formatStateName(s)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="rc-district">District</label>
                <select
                  id="rc-district"
                  name="district"
                  required
                  disabled={!state}
                  value={district}
                  onChange={e => handleDistrictChange(e.target.value)}
                >
                  <option value="">
                    {state
                      ? `Choose a district (${districtsForState.length} in ${formatStateName(state)})`
                      : "Select a state first"}
                  </option>
                  {districtsForState.map(item => (
                    <option key={item.district} value={item.district}>{item.district}</option>
                  ))}
                </select>
              </div>

              <div className="full-span">
                <div className="label-row">
                  <label htmlFor="rc-soil">Soil type</label>
                  {district && <span className={`inline-status ${soilCustomized ? "custom" : "auto"}`}>
                    {soilCustomized ? "Custom soil type" : "District default"}
                  </span>}
                </div>
                <select
                  id="rc-soil"
                  name="soil_type"
                  required
                  disabled={!district}
                  aria-describedby="rc-soil-hint"
                  value={soilType}
                  onChange={e => {
                    setSoilType(e.target.value);
                    resetOutcome();
                  }}
                >
                  <option value="">
                    {district ? "Choose a soil type" : "Auto-populated after selecting a district"}
                  </option>
                  {regional.soil_types.map(soil => (
                    <option key={soil} value={soil}>{soil}</option>
                  ))}
                </select>
                <p className="field-hint" id="rc-soil-hint">
                  {!district
                    ? "Automatically fills once you pick a district."
                    : soilType === "Unknown"
                      ? "Historical soil data is recorded as Unknown for this district. You can recommend crops as-is or choose a specific soil type."
                      : soilCustomized
                        ? <>Using your selected soil type instead of district default ({districtDefaultSoil}).{" "}
                          <button type="button" className="text-link" onClick={() => {
                            setSoilType(districtDefaultSoil);
                            resetOutcome();
                          }}>Reset to default</button></>
                        : "Automatically populated from historical district soil data. You may adjust it if your field differs."}
                </p>
              </div>
            </div>
          </fieldset>

          <fieldset className="field-group">
            <legend>Planting date &amp; agricultural season</legend>
            <div className="field-grid">
              <div>
                <label htmlFor="rc-date">Planting / reference date</label>
                <input
                  id="rc-date"
                  name="date"
                  type="date"
                  required={!manualOverride}
                  aria-describedby="rc-date-hint"
                  value={selectedDate}
                  onChange={e => handleDateChange(e.target.value)}
                />
                <p className="field-hint" id="rc-date-hint">
                  Jun–Sep: Kharif · Oct–Feb: Rabi · Mar–May: Summer.
                </p>
              </div>

              <div>
                <div className="label-row">
                  <label htmlFor="rc-season">Agricultural season</label>
                  {effectiveSeason && <span className={`inline-status ${manualOverride ? "custom" : "auto"}`}>
                    {manualOverride ? "Manual selection" : "Based on planting date"}
                  </span>}
                </div>
                <select
                  id="rc-season"
                  name="season"
                  required
                  aria-describedby={seasonMeta ? "rc-season-hint" : undefined}
                  value={effectiveSeason}
                  onChange={e => handleSeasonSelect(e.target.value)}
                >
                  <option value="">Select a date or choose a season</option>
                  {regional.seasons.map(seas => {
                    const details = SEASON_DETAILS[seas];
                    return (
                      <option key={seas} value={seas}>
                        {seas}{details ? ` (${details.period})` : ""}
                      </option>
                    );
                  })}
                </select>
                <div className="override-row">
                  <label className="checkbox-label" htmlFor="rc-override">
                    <input
                      id="rc-override"
                      type="checkbox"
                      checked={manualOverride}
                      onChange={e => handleOverrideToggle(e.target.checked)}
                    />
                    <span>Choose the season manually</span>
                  </label>
                </div>
                {seasonMeta && <p className="field-hint" id="rc-season-hint">{seasonMeta.note}.</p>}
              </div>
            </div>
          </fieldset>

          <button type="submit">
            {busy ? "Finding crop matches…" : "Get crop recommendations"}
          </button>
        </fieldset>
        {error && <p className="notice" role="alert">{error}</p>}
      </form>
    </section>

    <div role="status">
      {result && (
        <section className="card result">
          <RegionalCropResult {...result} />
          <p className="field-hint">Saved to prediction history.</p>
        </section>
      )}
    </div>
  </>;
}

import React, {useState} from "react";
import {api, errorMessage} from "./api";
import PredictionResult from "./PredictionResult";
import {fieldGroups, fieldLabel, fields} from "./predictionDetails";

export default function Prediction({kind, options, onSaved}) {
  const crop = kind === "crop";
  const example = options.examples[crop ? "crop_recommendation" : "crop_yield"];
  const groups = fieldGroups[kind];
  const [values, setValues] = useState({});
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function change(key, value) {
    setValues(previous => ({...previous, [key]: value}));
    setAnswer(null);
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    const inputs = Object.fromEntries(groups.flatMap(group => group.keys.map(key =>
      [key, options.choices[key] ? values[key] : Number(values[key])])));
    if (!crop && inputs.area <= 0) {
      setError("Enter a cultivated area greater than zero hectares.");
      event.currentTarget.elements.area.focus();
      return;
    }

    setBusy(true);
    setError("");
    setAnswer(null);
    try {
      const {data} = await api.post("/" + kind, inputs);
      setAnswer(data);
      onSaved();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="page-intro">
      <h1>{crop ? "Advanced crop prediction" : "Estimate crop yield"}</h1>
      <p>{crop ? "Use your soil test readings (NPK & pH) and local weather measurements to get a detailed crop recommendation."
        : "Estimate how much of a crop you could harvest per hectare based on regional growing conditions."}</p>
    </div>
    <section className="card">
      <form onSubmit={submit} aria-busy={busy}>
        <fieldset className="form-fields" disabled={busy}>
          <div className="form-toolbar">
            <p>All fields are required.</p>
            <button className="secondary" type="button" onClick={() => {
              setValues(example);
              setAnswer(null);
              setError("");
            }}>Use example values</button>
          </div>
          {groups.map(({title, keys}) => <fieldset className="field-group" key={title}>
            <legend>{title}</legend>
            <div className="field-grid">{keys.map(key => {
              const field = fields[key];
              const choices = options.choices[key];
              const id = kind + "-" + key;
              const control = {
                id, name: key, required: true, "aria-describedby": id + "-hint",
                value: values[key] ?? "", onChange: event => change(key, event.target.value)
              };
              return <div key={key}>
                <label htmlFor={id}>{fieldLabel(key)}</label>
                {choices ? <select {...control}>
                  <option value="">{field.prompt}</option>
                  {choices.map(value => <option key={value} value={value}>{value.trim()}</option>)}
                </select> : <input {...control} type="number" step={field.step ?? "any"}
                  min={field.min} max={field.max} placeholder={"e.g. " + Number(Number(example[key]).toPrecision(5))} />}
                <p className="field-hint" id={id + "-hint"}>{field.hint}</p>
              </div>;
            })}</div>
          </fieldset>)}
          {!crop && options.years && <p className="field-hint">The model learned from harvests between {options.years.join(" and ")}.</p>}
          <button type="submit">{busy ? "Calculating…" : crop ? "Get crop recommendation" : "Estimate harvest per hectare"}</button>
        </fieldset>
        {error && <p className="notice" role="alert">{error}</p>}
      </form>
    </section>
    <div role="status">{answer && <section className="card result">
      <PredictionResult kind={kind} answer={answer} inputs={values} years={options.years} />
      <p className="field-hint">Saved to prediction history.</p>
    </section>}</div>
  </>;
}

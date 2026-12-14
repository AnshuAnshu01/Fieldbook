import React from "react";
import {formatResult} from "./predictionDetails";

export default function PredictionResult({kind, answer, inputs, years}) {
  const crop = kind === "crop";
  const total = Number(inputs.area) * Number(answer.value);
  return <>
    <p className="result-label">{crop ? "Suggested crop" : "Estimated harvest per hectare"}</p>
    <h2>{formatResult(kind, answer.value)}</h2>
    <p>{crop
      ? "This is the crop the model suggests based on the soil test readings and local weather you entered."
      : "This is the model's estimated average harvest for each hectare of the selected crop in the region and growing season you entered."}</p>
    {!crop && Number.isFinite(total) && <p>
      <strong>{total.toLocaleString(undefined, {maximumSignificantDigits: 6})} tonnes</strong> estimated across {Number(inputs.area).toLocaleString()} hectares.
    </p>}
    {!crop && <p>This model uses regional data, so an individual field may produce a different yield.</p>}
    {!crop && answer.outside_training_years === true && <p className="notice">
      {inputs.year} is outside the years used to train the model{years ? " (" + years.join(" to ") + ")" : ""}. The estimate may be less reliable for this year.
    </p>}
  </>;
}

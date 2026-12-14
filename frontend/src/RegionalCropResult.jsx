import React from "react";
import {cropCategoryLabel, formatCropName, formatStateName} from "./predictionDetails";

export default function RegionalCropResult({answer, inputs, dateUsed, manualOverride, compact = false}) {
  const recommendations = answer.recommendations?.length
    ? answer.recommendations
    : answer.value ? [{crop: answer.value}] : [];

  return <div className="regional-results">
    <div className="regional-results-header">
      <div>
        <p className="result-label">
          Regional recommendation
        </p>
        <h2>
          Crop matches for {inputs.district}, {formatStateName(inputs.state)}
        </h2>
      </div>
      <div className="result-pills" aria-label="Selected growing profile">
        <span className="pill">{inputs.soil_type}</span>
        <span className="pill">
          {inputs.season} season
          {!compact && (manualOverride ? " (manual)" : dateUsed ? ` (${dateUsed})` : "")}
        </span>
      </div>
    </div>

    <div className={`crop-cards-grid count-${recommendations.length}`}>
      {recommendations.map((item, index) => {
        const hasScore = Number.isFinite(item.percentage);
        const barWidth = Math.max(0, Math.min(100, item.percentage));
        return <article className={`crop-rec-card rank-${index + 1}`} key={item.crop}>
          <div className="crop-rec-top">
            <span className="rank-badge">{index === 0 ? "Top match" : `Match ${index + 1}`}</span>
            <span className="category-chip">{cropCategoryLabel(item.crop)}</span>
          </div>
          <h3 className="crop-rec-name">{formatCropName(item.crop)}</h3>
          {hasScore && <>
            <div>
              <span className="score-value">{item.percentage}%</span>
              <span className="score-caption">match score</span>
            </div>
            <div className="score-bar-track" aria-hidden="true">
              <div className="score-bar-fill" style={{width: `${barWidth}%`}} />
            </div>
          </>}
        </article>;
      })}
    </div>

    {!compact && <p className="field-hint">
      Match scores reflect the model’s historical crop patterns for your selected conditions.
    </p>}
  </div>;
}

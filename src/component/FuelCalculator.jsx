import React, { useMemo, useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import { convertStateForUnitSystem, parsePositiveNumber } from "./fuelUnits.js";

const UNIT_SYSTEMS = {
  metric: {
    label: "Metric",
    distanceLabel: "Distance",
    distanceUnit: "km",
    efficiencyLabel: "Fuel efficiency",
    efficiencyUnit: "L/100km",
    priceLabel: "Fuel price",
    priceUnit: "per litre",
    fuelUnit: "litres",
    distancePerCostUnit: "km",
  },
  imperial: {
    label: "Imperial",
    distanceLabel: "Distance",
    distanceUnit: "miles",
    efficiencyLabel: "Fuel efficiency",
    efficiencyUnit: "MPG",
    priceLabel: "Fuel price",
    priceUnit: "per gallon",
    fuelUnit: "gallons",
    distancePerCostUnit: "mile",
  },
};

const NUMBER_FORMATTERS = {
  0: new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }),
  1: new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }),
  2: new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }),
};

const CURRENCY_FORMATTER = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const INITIAL_STATE = {
  unitSystem: "imperial",
  distance: "",
  efficiency: "",
  price: "",
};

function formatNumber(value, digits = 2) {
  const formatter = NUMBER_FORMATTERS[digits] || NUMBER_FORMATTERS[2];
  return formatter.format(value);
}

function formatCurrency(value) {
  return `$${CURRENCY_FORMATTER.format(value)}`;
}

function getValidationErrors(state) {
  const errors = {};
  const distance = parsePositiveNumber(state.distance);
  const efficiency = parsePositiveNumber(state.efficiency);
  const price = parsePositiveNumber(state.price);

  if (state.distance !== "" && distance === null) {
    errors.distance = "Enter a distance greater than 0.";
  }

  if (state.efficiency !== "" && efficiency === null) {
    errors.efficiency = "Enter a fuel efficiency greater than 0.";
  }

  if (state.price !== "" && price === null) {
    errors.price = "Enter a fuel price greater than 0.";
  }

  return errors;
}

const FuelCalculator = () => {
  const [state, setState] = useState(INITIAL_STATE);

  const validationErrors = useMemo(() => getValidationErrors(state), [state]);
  const hasErrors = Object.keys(validationErrors).length > 0;

  const calculations = useMemo(() => {
    const distance = parsePositiveNumber(state.distance);
    const efficiency = parsePositiveNumber(state.efficiency);
    const price = parsePositiveNumber(state.price);

    if (distance === null || efficiency === null || price === null) {
      return null;
    }

    if (state.unitSystem === "metric") {
      const fuelNeeded = (distance * efficiency) / 100;
      const totalCost = fuelNeeded * price;

      return {
        fuelNeeded,
        totalCost,
        costPerDistance: totalCost / distance,
      };
    }

    const fuelNeeded = distance / efficiency;
    const totalCost = fuelNeeded * price;

    return {
      fuelNeeded,
      totalCost,
      costPerDistance: totalCost / distance,
    };
  }, [state]);

  const unitConfig = UNIT_SYSTEMS[state.unitSystem];

  const handleUnitChange = (nextUnitSystem) => {
    setState((current) => convertStateForUnitSystem(current, nextUnitSystem));
  };

  return (
    <div className="container mt-4">
      <div className="modern-calculator-card">
        <div className="fuel-calculator-header">
          <h1>Fuel Calculator</h1>
          <p className="fuel-calculator-intro">
            Estimate trip fuel consumption and cost with metric or imperial units.
          </p>
        </div>
        <div className="fuel-calculator-body">

          <div
            className="fuel-unit-toggle"
            role="group"
            aria-label="Unit system"
          >
            {Object.entries(UNIT_SYSTEMS).map(([key, config]) => (
              <button
                key={key}
                type="button"
                className={`fuel-unit-chip ${
                  state.unitSystem === key ? "is-active" : ""
                }`}
                onClick={() => handleUnitChange(key)}
                aria-pressed={state.unitSystem === key}
              >
                {config.label}
              </button>
            ))}
          </div>

          <div className="fuel-form-grid">
            <div className="form-group">
              <label htmlFor="fuel-distance">
                {unitConfig.distanceLabel} ({unitConfig.distanceUnit})
              </label>
              <input
                id="fuel-distance"
                aria-invalid={Boolean(validationErrors.distance)}
                aria-describedby={
                  validationErrors.distance ? "fuel-distance-error" : undefined
                }
                type="number"
                className="form-control"
                value={state.distance}
                onChange={(event) =>
                  setState((current) => ({
                    ...current,
                    distance: event.target.value,
                  }))
                }
                min="0"
                step="any"
                placeholder={`Enter distance in ${unitConfig.distanceUnit}`}
              />
              {validationErrors.distance && (
                <div
                  id="fuel-distance-error"
                  className="fuel-field-error"
                  role="alert"
                >
                  {validationErrors.distance}
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="fuel-efficiency">
                {unitConfig.efficiencyLabel} ({unitConfig.efficiencyUnit})
              </label>
              <input
                id="fuel-efficiency"
                aria-invalid={Boolean(validationErrors.efficiency)}
                aria-describedby={
                  validationErrors.efficiency ? "fuel-efficiency-error" : undefined
                }
                type="number"
                className="form-control"
                value={state.efficiency}
                onChange={(event) =>
                  setState((current) => ({
                    ...current,
                    efficiency: event.target.value,
                  }))
                }
                min="0"
                step="any"
                placeholder={
                  state.unitSystem === "metric" ? "e.g. 7.5" : "e.g. 32.1"
                }
              />
              {validationErrors.efficiency && (
                <div
                  id="fuel-efficiency-error"
                  className="fuel-field-error"
                  role="alert"
                >
                  {validationErrors.efficiency}
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="fuel-price">
                {unitConfig.priceLabel} ({unitConfig.priceUnit})
              </label>
              <input
                id="fuel-price"
                aria-invalid={Boolean(validationErrors.price)}
                aria-describedby={
                  validationErrors.price ? "fuel-price-error" : undefined
                }
                type="number"
                className="form-control"
                value={state.price}
                onChange={(event) =>
                  setState((current) => ({
                    ...current,
                    price: event.target.value,
                  }))
                }
                min="0"
                step="any"
                placeholder={`Enter price ${unitConfig.priceUnit}`}
              />
              {validationErrors.price && (
                <div
                  id="fuel-price-error"
                  className="fuel-field-error"
                  role="alert"
                >
                  {validationErrors.price}
                </div>
              )}
            </div>
          </div>

          <div className="fuel-results">
            <div className="fuel-result-card">
              <span className="fuel-result-label">Estimated fuel needed</span>
              <strong className="fuel-result-value">
                {calculations
                  ? `${formatNumber(calculations.fuelNeeded, 2)} ${unitConfig.fuelUnit}`
                  : "--"}
              </strong>
            </div>
            <div className="fuel-result-card">
              <span className="fuel-result-label">Total cost</span>
              <strong className="fuel-result-value">
                {calculations ? formatCurrency(calculations.totalCost) : "--"}
              </strong>
            </div>
            <div className="fuel-result-card">
              <span className="fuel-result-label">
                Cost per {unitConfig.distancePerCostUnit}
              </span>
              <strong className="fuel-result-value">
                {calculations
                  ? `${formatCurrency(calculations.costPerDistance)}/${unitConfig.distancePerCostUnit}`
                  : "--"}
              </strong>
            </div>
          </div>

          {hasErrors && (
            <p className="fuel-calculator-note" role="status">
              Fix the highlighted fields to see an updated estimate.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default FuelCalculator;

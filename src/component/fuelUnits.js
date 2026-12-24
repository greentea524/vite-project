const MILES_PER_KM = 0.621371;
const LITRES_PER_GALLON = 3.785411784;
// MPG and L/100km are reciprocals, so one constant converts both ways
const MPG_CONSTANT = 235.214583;

export function parsePositiveNumber(value) {
  if (value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

// For text going back into an <input type="number">. Not Intl.NumberFormat:
// its grouping ("1,609.34") is not a valid number to the input, which blanked
// the field whenever a conversion reached 1,000.
function toInputValue(value, digits) {
  return String(Number(value.toFixed(digits)));
}

function convert(value, toNext, digits = 2) {
  const parsed = parsePositiveNumber(value);
  return parsed === null ? value : toInputValue(toNext(parsed), digits);
}

export function convertStateForUnitSystem(state, nextUnitSystem) {
  if (state.unitSystem === nextUnitSystem) return state;

  const efficiency = convert(state.efficiency, (v) => MPG_CONSTANT / v);

  if (nextUnitSystem === "imperial") {
    return {
      unitSystem: nextUnitSystem,
      distance: convert(state.distance, (v) => v * MILES_PER_KM),
      efficiency,
      price: convert(state.price, (v) => v * LITRES_PER_GALLON),
    };
  }

  return {
    unitSystem: nextUnitSystem,
    distance: convert(state.distance, (v) => v / MILES_PER_KM),
    efficiency,
    // A third decimal so $3.50/gal survives the round trip through litres
    price: convert(state.price, (v) => v / LITRES_PER_GALLON, 3),
  };
}

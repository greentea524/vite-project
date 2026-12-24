import { describe, it, expect } from "vitest";
import { convertStateForUnitSystem, parsePositiveNumber } from "./fuelUnits.js";

const imperial = {
  unitSystem: "imperial",
  distance: "1000",
  efficiency: "30",
  price: "3.5",
};

describe("convertStateForUnitSystem", () => {
  it("produces values a number input accepts at 1,000 and above", () => {
    const metric = convertStateForUnitSystem(imperial, "metric");

    expect(metric.distance).toBe("1609.34");
    expect(parsePositiveNumber(metric.distance)).toBe(1609.34);
  });

  it("returns to the original values after a round trip", () => {
    const metric = convertStateForUnitSystem(imperial, "metric");

    expect(convertStateForUnitSystem(metric, "imperial")).toEqual(imperial);
  });

  it("leaves empty and invalid fields as typed", () => {
    const next = convertStateForUnitSystem(
      { ...imperial, distance: "", efficiency: "-4" },
      "metric",
    );

    expect(next.distance).toBe("");
    expect(next.efficiency).toBe("-4");
  });
});

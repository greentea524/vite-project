import { describe, expect, it } from "vitest";
import { stickVector } from "./touch";

describe("stickVector", () => {
  it("ignores a thumb resting near the centre", () => {
    expect(stickVector(0, 0, 40)).toEqual({ forward: 0, strafe: 0 });
    expect(stickVector(4, -4, 40)).toEqual({ forward: 0, strafe: 0 });
  });

  it("flies forward when pushed up and sideways when pushed across", () => {
    const up = stickVector(0, -40, 40);
    expect(up.forward).toBeCloseTo(1);
    expect(up.strafe).toBeCloseTo(0);

    const left = stickVector(-40, 0, 40);
    expect(left.forward).toBeCloseTo(0);
    expect(left.strafe).toBeCloseTo(-1);
  });

  it("is slower for a small push than for a full one", () => {
    const { forward } = stickVector(0, -20, 40);
    expect(forward).toBeGreaterThan(0);
    expect(forward).toBeLessThan(0.5);
  });

  it("never exceeds full speed, on diagonals or past the edge", () => {
    const { forward, strafe } = stickVector(300, 300, 40);
    expect(Math.hypot(forward, strafe)).toBeCloseTo(1);
    expect(forward).toBeLessThan(0);
  });

  it("stays still if the stick has no size yet", () => {
    expect(stickVector(10, 10, 0)).toEqual({ forward: 0, strafe: 0 });
  });
});

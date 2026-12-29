import { useMemo } from "react";
import { useColorMode } from "../../colorMode.js";
import {
  bucketOf,
  calendarGrid,
  heatThresholds,
  rampIndexOf,
  summarizeSlice,
} from "./model.js";
import { PALETTES } from "./palette.js";
import { USERNAME, useContributions } from "./useContributions.js";
import { useElementWidth } from "./useElementWidth.js";
import NewTabLink from "../NewTabLink.jsx";
import "./analytics.css";

const PITCH = 13;
const CELL = 10;
// Below this width a whole year is an unreadable smear, so show half of it
const FULL_YEAR_WIDTH = 520;
const HALF_YEAR_WEEKS = 26;

/** The year at a glance, for Home. The dashboard is the one to explore. */
function ActivityStrip() {
  const palette = PALETTES[useColorMode()];
  const { data, isPending, isError } = useContributions();
  const [wrapRef, width] = useElementWidth(800);

  const series = useMemo(() => data ?? [], [data]);
  const thresholds = useMemo(() => heatThresholds(series), [series]);
  const allColumns = useMemo(() => calendarGrid(series).columns, [series]);
  const { total, activeDays } = useMemo(() => summarizeSlice(series), [series]);

  if (isError) {
    return (
      <p className="lede">
        The numbers couldn't be loaded just now.{" "}
        <NewTabLink href={`https://github.com/${USERNAME}`}>
          See them on GitHub
        </NewTabLink>
      </p>
    );
  }

  const isHalf = width < FULL_YEAR_WIDTH;
  const columns = isHalf ? allColumns.slice(-HALF_YEAR_WEEKS) : allColumns;
  const weeks = columns.length || (isHalf ? HALF_YEAR_WEEKS : 53);

  return (
    <div className="strip" aria-busy={isPending}>
      <p>
        <strong className="strip-total">
          {isPending ? "…" : total.toLocaleString()}
        </strong>
        <span className="lede">contributions in the last year</span>
      </p>
      <div ref={wrapRef}>
        <svg
          viewBox={`0 0 ${weeks * PITCH - (PITCH - CELL)} ${7 * PITCH - (PITCH - CELL)}`}
          role="img"
          aria-label={
            isPending
              ? "Loading the contribution calendar"
              : `Contribution calendar: active on ${activeDays} of the last ${series.length} days`
          }
        >
          {columns.map((column, x) =>
            column.cells.map(
              (day, y) =>
                day && (
                  <rect
                    key={day.date}
                    x={x * PITCH}
                    y={y * PITCH}
                    width={CELL}
                    height={CELL}
                    rx="2.5"
                    fill={
                      day.count > 0
                        ? palette.heat[
                            rampIndexOf(
                              bucketOf(day.count, thresholds),
                              thresholds.length,
                            )
                          ]
                        : palette.empty
                    }
                  >
                    <title>{`${day.date}: ${day.count}`}</title>
                  </rect>
                ),
            ),
          )}
        </svg>
        {isHalf && <p className="strip-note">The calendar shows the last 6 months.</p>}
      </div>
    </div>
  );
}

export default ActivityStrip;

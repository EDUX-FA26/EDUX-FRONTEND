import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRevenuePlot, TOP, BOTTOM } from "./revenueChartData.js";

test("zero revenue uses a true zero baseline and no invented peak", () => {
  const plot = makeRevenuePlot([{ key: "a", revenue: 0 }, { key: "b", revenue: 0 }]);
  assert.deepEqual(plot.ticks.map((tick) => tick.value), [0]);
  assert.ok(plot.points.every((point) => point.y === BOTTOM));
});

test("bar heights and line points share a proportional scale", () => {
  const plot = makeRevenuePlot([{ revenue: 0 }, { revenue: 50 }, { revenue: 100 }]);
  assert.equal(plot.points[0].y, BOTTOM);
  assert.equal(plot.points[1].y, (TOP + BOTTOM) / 2);
  assert.equal(plot.points[2].y, TOP);
});

test("negative values are shown below zero", () => {
  const plot = makeRevenuePlot([{ revenue: -50 }, { revenue: 0 }, { revenue: 50 }]);
  assert.equal(plot.points[0].y, BOTTOM);
  assert.equal(plot.points[1].y, plot.baseline);
  assert.equal(plot.points[2].y, TOP);
});

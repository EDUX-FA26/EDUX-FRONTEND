export const WIDTH = 960;
export const HEIGHT = 275;
export const LEFT = 92;
export const RIGHT = 24;
export const TOP = 20;
export const BOTTOM = 205;
const PLOT_WIDTH = WIDTH - LEFT - RIGHT;
const PLOT_HEIGHT = BOTTOM - TOP;

export function makeRevenuePlot(months) {
  const values = months.map((month) => Number(month.revenue) || 0);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const range = max - min || 1;
  const y = (value) => BOTTOM - ((value - min) / range) * PLOT_HEIGHT;
  const baseline = y(0);
  const points = months.map((month, index) => ({
    ...month,
    value: values[index],
    x: LEFT + (index + 0.5) * (PLOT_WIDTH / months.length),
    y: y(values[index]),
  }));
  const ticks = max === min ? [{ value: 0, y: baseline }] : Array.from({ length: 5 }, (_, i) => {
    const value = min + (range * i) / 4;
    return { value, y: y(value) };
  });
  const line = points.map((point, i) => `${i === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const area = points.length ? `${line} L ${points[points.length - 1].x} ${baseline} L ${points[0].x} ${baseline} Z` : "";
  return { points, ticks, baseline, line, area };
}

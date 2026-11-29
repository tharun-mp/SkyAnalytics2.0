export const CHART = {
  axis: '#8aa0c6',
  grid: '#1b2f52',
  sky: '#38bdf8',
  teal: '#14b8a6',
  amber: '#f59e0b',
  rose: '#f43f5e',
  green: '#22c55e',
  navy: '#4a6ba8',
  purple: '#a78bfa',
  palette: ['#38bdf8', '#14b8a6', '#f59e0b', '#f43f5e', '#22c55e', '#a78bfa', '#4a6ba8', '#7a9bd0'],
};

export const STATUS_COLOR: Record<string, string> = {
  Completed: CHART.green,
  Delayed: CHART.amber,
  Cancelled: CHART.rose,
};

export const CANCEL_REASON_COLOR: Record<string, string> = {
  Weather: CHART.sky,
  'Technical Issue': CHART.amber,
  'Air Traffic Control': CHART.teal,
  'Crew Shortage': CHART.rose,
  Security: CHART.purple,
};

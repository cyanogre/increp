export interface ChartDatum {
  /** Stable key (e.g. week start or session id). */
  key: string;
  /** Short axis label ("12 may"). */
  tick: string;
  /** Longer label for the readout and the data table ("Semana del 12 may"). */
  label: string;
  /** Plotted value; null = no data (nothing drawn). */
  value: number | null;
  /** Formatted value ("4.250 kg"). */
  display: string;
  /** Position on a time axis (ms). Line charts space points by it when given. */
  t?: number;
}

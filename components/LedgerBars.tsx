// The pillar ledger: label, bar, printed value, aligned in one row.
export type LedgerRow = {
  label: string;
  value: number;
  text: string;
  fill: string;
};

export function LedgerBars({ rows, max = 100 }: { rows: LedgerRow[]; max?: number }) {
  return (
    <ul className="grid gap-2.5">
      {rows.map((row) => (
        <li key={row.label} className="grid grid-cols-[6.5rem_minmax(0,1fr)_minmax(3rem,auto)] items-center gap-3">
          <span className="truncate">{row.label}</span>
          <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-track">
            <span
              className="block h-full rounded-full"
              style={{ width: `${max > 0 ? (row.value / max) * 100 : 0}%`, background: row.fill }}
            />
          </span>
          <span className="min-w-14 text-right font-medium whitespace-nowrap tabular-nums">{row.text}</span>
        </li>
      ))}
    </ul>
  );
}

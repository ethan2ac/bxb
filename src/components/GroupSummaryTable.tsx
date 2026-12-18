export interface GroupSummaryRow {
  key: string;
  label: string;
  values: number[];
  emphasize?: boolean;
}

interface GroupSummaryTableProps {
  caption: string;
  groupLabels: string[];
  rows: GroupSummaryRow[];
}

export function GroupSummaryTable({ caption, groupLabels, rows }: GroupSummaryTableProps) {
  const showTotal = groupLabels.length > 1;
  const head = 'whitespace-nowrap pb-2 pl-3 text-right font-medium text-muted';

  return (
    <table className="w-full text-sm">
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <td />
          {groupLabels.map((g) => (
            <th key={g} scope="col" className={head}>
              {g}
            </th>
          ))}
          {showTotal && (
            <th scope="col" className={head}>
              Total
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className={`border-t border-rule ${row.emphasize ? 'font-medium text-accent' : ''}`}>
            <th scope="row" className={`py-2 text-left ${row.emphasize ? 'font-medium' : 'font-normal text-ink-2'}`}>
              {row.label}
            </th>
            {row.values.map((v, i) => (
              <td key={groupLabels[i]} className="py-2 pl-3 text-right">
                {v}
              </td>
            ))}
            {showTotal && (
              <td className="py-2 pl-3 text-right font-medium">{row.values.reduce((a, b) => a + b, 0)}</td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

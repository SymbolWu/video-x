import type { ReactNode } from "react";
import RcTable, { type ColumnType } from "@rc-component/table";

type TableRecord = {
  key: string;
  cells: { content: ReactNode; colSpan?: number }[];
  className: string;
};

export type TableColumn<T> = {
  key: string;
  title: ReactNode;
  width?: number;
  align?: "left" | "center" | "right";
  fixed?: "left" | "right";
  colSpan?: (row: T) => number;
  render: (row: T) => ReactNode;
};

export function Table<T extends object>({
  label,
  columns,
  rows,
  rowKey,
  minWidth,
  empty = "暂无数据",
  isRowSelected,
  rowClassName,
}: {
  label: string;
  columns: readonly TableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  minWidth?: number;
  empty?: ReactNode;
  isRowSelected?: (row: T) => boolean;
  rowClassName?: (row: T) => string | undefined;
}) {
  const rcColumns: ColumnType<TableRecord>[] = columns.map(
    ({ render: _render, colSpan, ...column }, index) => ({
      ...column,
      onCell: colSpan
        ? (row) => ({ colSpan: row.cells[index]?.colSpan })
        : undefined,
      render: (_value, row) => row.cells[index]?.content,
    }),
  );
  const records = rows.map((row) => ({
    key: rowKey(row),
    cells: columns.map(({ render, colSpan }) => ({
      content: render(row),
      colSpan: colSpan?.(row),
    })),
    className: [
      rowClassName?.(row),
      isRowSelected?.(row) && "glass-table-selected",
    ]
      .filter(Boolean)
      .join(" "),
  }));
  return (
    <section className="glass-table-region" data-glass-panel aria-label={label}>
      <RcTable<TableRecord>
        prefixCls="glass-table"
        aria-label={label}
        columns={rcColumns}
        data={records}
        rowKey="key"
        scroll={minWidth ? { x: minWidth } : undefined}
        emptyText={empty}
        tableLayout="fixed"
        rowClassName={(row) => row.className}
      />
    </section>
  );
}

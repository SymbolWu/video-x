import { lazy, Suspense, type ReactNode } from "react";
import type { ColumnType, TableProps } from "@rc-component/table";
import { Spinner } from "../Spinner/Spinner";

type TableRecord = { key: string; cells: ReactNode[]; selected: boolean };

const RcTable = lazy(async () => {
  const { default: Table } = await import("@rc-component/table");
  return { default: (props: TableProps<TableRecord>) => <Table {...props} /> };
});

export type TableColumn<T> = {
  key: string;
  title: ReactNode;
  width?: number;
  align?: "left" | "center" | "right";
  fixed?: "left" | "right";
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
}: {
  label: string;
  columns: readonly TableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  minWidth?: number;
  empty?: ReactNode;
  isRowSelected?: (row: T) => boolean;
}) {
  const rcColumns: ColumnType<TableRecord>[] = columns.map(
    ({ render: _render, ...column }, index) => ({
      ...column,
      render: (_value, row) => row.cells[index],
    }),
  );
  const records = rows.map((row) => ({
    key: rowKey(row),
    cells: columns.map(({ render }) => render(row)),
    selected: isRowSelected?.(row) ?? false,
  }));
  return (
    <section className="glass-table-region" aria-label={label}>
      <Suspense fallback={<Spinner label="加载表格" />}>
        <RcTable
          prefixCls="glass-table"
          aria-label={label}
          columns={rcColumns}
          data={records}
          rowKey="key"
          scroll={minWidth ? { x: minWidth } : undefined}
          emptyText={empty}
          tableLayout="fixed"
          rowClassName={
            isRowSelected
              ? (row) => (row.selected ? "glass-table-selected" : "")
              : undefined
          }
        />
      </Suspense>
    </section>
  );
}

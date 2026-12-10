import type { CSSProperties, ReactNode } from "react";
import { useFixedColumns, type FixedColumnSide } from "./useFixedColumns";

export type DataTableColumn<T> = {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  width?: string | number;
  align?: "left" | "center" | "right";
  fixed?: FixedColumnSide;
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty = "暂无数据",
  caption,
  className,
  minWidth,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: ReactNode;
  caption?: string;
  className?: string;
  minWidth?: string | number;
}) {
  const { tableRef, fixedCells } = useFixedColumns(columns);
  return (
    <div
      className={
        "vx-table-wrap vx-table-scroll" + (className ? " " + className : "")
      }
    >
      <table className="vx-table" ref={tableRef} style={{ minWidth }}>
        {caption && <caption>{caption}</caption>}
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th
                key={column.key}
                scope="col"
                {...fixedCells[index]}
                style={{
                  ...fixedCells[index]?.style,
                  width: column.width,
                  textAlign: column.align,
                }}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((column, index) => (
                  <td
                    key={column.key}
                    {...fixedCells[index]}
                    style={
                      {
                        ...fixedCells[index]?.style,
                        textAlign: column.align,
                      } as CSSProperties
                    }
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td className="vx-table-empty" colSpan={columns.length}>
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

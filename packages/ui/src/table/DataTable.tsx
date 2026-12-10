import type { HTMLAttributes, ReactNode } from "react";
import { useFixedColumns, type FixedColumnSide } from "./useFixedColumns";

type TableColumn = {
  key: string;
  header: ReactNode;
  width?: string | number;
  align?: "left" | "center" | "right";
  fixed?: FixedColumnSide;
};

export type DataTableColumn<T> = TableColumn & { cell: (row: T) => ReactNode };

type CellProps = HTMLAttributes<HTMLTableCellElement> & {
  "data-column": string;
};

type DataTableProps<T> = {
  caption?: string;
  className?: string;
  minWidth?: string | number;
  layout?: "fixed";
  align?: TableColumn["align"];
  scrollLabel?: string;
} & (
  | {
      columns: readonly DataTableColumn<T>[];
      rows: readonly T[];
      rowKey: (row: T) => string;
      empty?: ReactNode;
    }
  | {
      columns: readonly TableColumn[];
      renderRows: (cellProps: (key: string) => CellProps) => ReactNode;
    }
);

export function DataTable<T>({
  caption,
  className,
  minWidth,
  layout,
  align,
  scrollLabel,
  ...body
}: DataTableProps<T>) {
  const { columns } = body;
  const { tableRef, fixedCells } = useFixedColumns(columns);
  const cells = new Map(
    columns.map(({ key, align: columnAlign }, index) => [
      key,
      {
        ...fixedCells[index],
        "data-column": key,
        style: { ...fixedCells[index]?.style, textAlign: columnAlign ?? align },
      },
    ]),
  );
  const cellProps = (key: string): CellProps =>
    cells.get(key) ?? { "data-column": key };
  return (
    <div
      className={
        "vx-table-wrap vx-table-scroll" + (className ? " " + className : "")
      }
      role={scrollLabel ? "region" : undefined}
      aria-label={scrollLabel}
      tabIndex={scrollLabel ? 0 : undefined}
    >
      <table
        className="vx-table"
        ref={tableRef}
        style={{ minWidth, tableLayout: layout }}
      >
        {caption && <caption>{caption}</caption>}
        {layout === "fixed" && (
          <colgroup>
            {columns.map(({ key, width }) => (
              <col key={key} style={{ width }} />
            ))}
          </colgroup>
        )}
        <thead>
          <tr>
            {columns.map(({ key, header, width }) => {
              const cell = cellProps(key);
              return (
                <th
                  key={key}
                  scope="col"
                  {...cell}
                  style={{ ...cell.style, width }}
                >
                  {header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {"renderRows" in body ? (
            body.renderRows(cellProps)
          ) : body.rows.length ? (
            body.rows.map((row) => (
              <tr key={body.rowKey(row)}>
                {body.columns.map(({ key, cell }) => (
                  <td key={key} {...cellProps(key)}>
                    {cell(row)}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td className="vx-table-empty" colSpan={columns.length}>
                {body.empty === undefined ? "暂无数据" : body.empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

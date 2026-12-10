import { useLayoutEffect, useRef, type CSSProperties } from "react";

export type FixedColumnSide = "left" | "right";

export function useFixedColumns(
  columns: readonly { fixed?: FixedColumnSide }[],
) {
  const tableRef = useRef<HTMLTableElement>(null);
  const sides = columns.map((column) => column.fixed ?? "").join(",");
  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    const style = table.style;
    const fixed = Array.from(table.tHead?.rows[0]?.cells ?? []).filter(
      (cell) => cell.dataset.fixed,
    );
    if (!fixed.length) return;

    function measure() {
      const widths = fixed.map((cell) => cell.getBoundingClientRect().width);
      let left = 0;
      let right = 0;
      fixed.forEach((cell, i) => {
        if (cell.dataset.fixed !== "left") return;
        style.setProperty("--vx-fixed-" + cell.cellIndex, left + "px");
        left += widths[i]!;
      });
      for (let i = fixed.length - 1; i >= 0; i--) {
        const cell = fixed[i]!;
        if (cell.dataset.fixed !== "right") continue;
        style.setProperty("--vx-fixed-" + cell.cellIndex, right + "px");
        right += widths[i]!;
      }
    }
    measure();
    const observer = new ResizeObserver(measure);
    for (const cell of fixed) observer.observe(cell);
    return () => observer.disconnect();
  }, [sides]);

  const lastLeft = columns.findLastIndex(({ fixed }) => fixed === "left");
  const firstRight = columns.findIndex(({ fixed }) => fixed === "right");
  const fixedCells = columns.map(({ fixed }, i) =>
    fixed
      ? {
          "data-fixed": fixed,
          "data-fixed-edge":
            i === lastLeft || i === firstRight ? fixed : undefined,
          style: {
            "--vx-fixed-inset": `var(--vx-fixed-${i}, 0px)`,
          } as CSSProperties,
        }
      : undefined,
  );
  return { tableRef, fixedCells };
}

import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { Pagination, Select, type SelectProps } from "@video-x/glass-ui";

export function MediaCatalogPagination({
  label,
  pageSizeProps,
  ...pagination
}: Omit<ComponentProps<typeof Pagination>, "simple"> & {
  label: string;
  pageSizeProps?: SelectProps;
}) {
  const footer = useRef<HTMLDivElement>(null);
  const [simple, setSimple] = useState(false);
  useLayoutEffect(() => {
    const element = footer.current!;
    const measure = () => setSimple(element.clientWidth < 800);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={footer}
      className="media-catalog-pagination glass-ui-controls"
      role="group"
      aria-label={label}
    >
      <Pagination {...pagination} simple={simple} />
      {pageSizeProps && <Select {...pageSizeProps} />}
    </div>
  );
}

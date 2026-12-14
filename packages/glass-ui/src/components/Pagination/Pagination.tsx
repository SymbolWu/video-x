import RcPagination from "@rc-component/pagination";

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  simple = false,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  simple?: boolean;
}) {
  return (
    <nav aria-label="分页" className="glass-pagination-nav">
      <RcPagination
        prefixCls="glass-pagination"
        current={page}
        pageSize={pageSize}
        total={total}
        onChange={onPageChange}
        showSizeChanger={false}
        showTitle={false}
        simple={simple}
        showTotal={(count, [first, last]) =>
          count ? `${first}–${last} / ${count} 条` : "0 条"
        }
        prevIcon={
          <button type="button" aria-label="上一页">
            ‹
          </button>
        }
        nextIcon={
          <button type="button" aria-label="下一页">
            ›
          </button>
        }
        jumpPrevIcon={<button type="button">…</button>}
        jumpNextIcon={<button type="button">…</button>}
      />
    </nav>
  );
}

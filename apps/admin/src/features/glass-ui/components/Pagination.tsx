import * as UI from "@video-x/glass-ui";
import { useState } from "react";
import type { ComponentReference } from "../Reference";

function PagerExample({ simple }: { simple?: boolean }) {
  const [page, setPage] = useState(1);
  return (
    <UI.Pagination
      simple={simple}
      page={page}
      pageSize={24}
      total={105}
      onPageChange={setPage}
    />
  );
}

export default {
  examples: [
    {
      title: "完整分页",
      preview: <PagerExample />,
      code: "<Pagination page={page} pageSize={24} total={105} onPageChange={setPage} />",
    },
    {
      title: "简洁分页",
      preview: <PagerExample simple />,
      code: "<Pagination\n  simple\n  page={page}\n  pageSize={24}\n  total={105}\n  onPageChange={setPage}\n/>",
    },
  ],
  props: [
    ["page", "number", "必填", "当前页，从 1 开始"],
    ["pageSize", "number", "必填", "每页条目数"],
    ["total", "number", "必填", "总条目数"],
    ["onPageChange", "(page: number) => void", "必填", "页码改变"],
    ["simple", "boolean", "false", "使用简洁模式"],
  ],
} satisfies ComponentReference;

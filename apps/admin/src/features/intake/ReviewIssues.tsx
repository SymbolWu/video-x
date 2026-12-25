import { Button } from "@video-x/glass-ui";
import { fieldIssues, type FieldIssue } from "../film-editor/FilmWorkspace";
import type { QuickEdit } from "./QuickEditDialog";
import { batchBlocker, type Row } from "./queueModel";

export const correctionLabels = {
  title: "补充片名",
  identifier: "补充编号",
  releaseDate: "修正日期",
  franchiseIds: "选择系列",
  studioIds: "选择片商",
};

export const corrections = {
  title: "请填写作品标题。",
  identifier: "请填写主编号 / 番号。",
  releaseDate: "请填写有效的发行日期。",
  franchiseIds: "系列有多项，请只保留一个。",
  studioIds: "片商有多项，请只保留一家。",
};

export function reviewIssues(row: Row) {
  return row.reviewed || row.publishedMediaId ? [] : fieldIssues(row.fields);
}

function fixable(issues: FieldIssue[]) {
  // The draft save endpoint checks the basic fields before any relation can be saved.
  const basic = issues.find(
    (i) => i.field !== "studioIds" && i.field !== "franchiseIds",
  );
  return basic ? [basic] : issues;
}

export function ReviewIssues({
  rows,
  correct,
  busy,
}: {
  rows: { row: Row; issues: FieldIssue[] }[];
  correct: QuickEdit;
  busy: boolean;
}) {
  if (!rows.length) return null;
  return (
    <section className="review-issues" aria-label="核对前需修正">
      <strong>有 {rows.length} 条草稿需要修正</strong>
      <ul>
        {rows.map(({ row, issues }) => (
          <li key={row.id}>
            <div>
              <strong>{row.fields.title || "未命名草稿"}</strong>
              <small>
                {[row.fields.identifier, row.relativePath]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
              <span>
                {issues.map(({ field }) => corrections[field]).join("")}
              </span>
            </div>
            <div className="glass-actions">
              {fixable(issues).map((issue) => (
                <Button
                  key={issue.field}
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  disabledReason={batchBlocker(row)}
                  onClick={() => correct(row, issue)}
                >
                  {correctionLabels[issue.field]}
                </Button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

import { useState, type MouseEvent } from "react";
import { Button, Icon } from "@video-x/glass-ui";
import { QueueDialog } from "./QueueControls";
import { MoveStatus } from "../storage/StoragePicker";
import { DraftCoverage } from "./SourceReview";
import { issue, issueLabels, type Row } from "./queueModel";
export function IntakeCover({ row }: { row: Row }) {
  const [open, setOpen] = useState(false);
  const draft = row.fields.posterId,
    source = row.lookup?.candidate?.posterId;
  const ids = [...new Set([draft, source].filter((id): id is string => !!id))];
  if (!ids.length)
    return (
      <span className="queue-no-cover">
        <Icon size={16} name="film" />
        <small>缺封面</small>
      </span>
    );
  return (
    <>
      <Button
        variant="link"
        size="sm"
        className="queue-cover-trigger"
        tooltip="放大封面"
        onClick={() => setOpen(true)}
        aria-label={"放大" + row.fields.title + "的封面"}
        icon={
          <span className="queue-cover">
            <img src={"/api/art/" + ids[0]} alt="" />
            <small>{draft ? "草稿" : "候选"}</small>
          </span>
        }
      />
      {open && (
        <QueueDialog
          title={"封面预览 · " + row.fields.title}
          close={() => setOpen(false)}
        >
          <div className="cover-compare">
            {ids.map((id) => (
              <figure key={id}>
                <figcaption>
                  {id === draft
                    ? id === source
                      ? "草稿与来源封面"
                      : "当前草稿"
                    : "来源候选"}
                </figcaption>
                <img src={"/api/art/" + id} alt={row.fields.title + "封面"} />
              </figure>
            ))}
          </div>
        </QueueDialog>
      )}
    </>
  );
}
export function ReviewCard({
  row: r,
  edit,
  compare,
}: {
  row: Row;
  edit: () => void;
  compare?: () => void;
}) {
  const problem = issue(r);
  return (
    <article>
      <IntakeCover row={r} />
      <div>
        <h3>{r.fields.title}</h3>
        <p>
          {[...r.actors, ...(r.fields.sourceNames?.actors ?? [])].join("、") ||
            "无演员"}{" "}
          · {r.categoryName} ·{" "}
          {r.fields.releaseDate ?? r.fields.releaseYear ?? "日期未知"}
        </p>
        <p>
          本地文件探测 ·{" "}
          {[...r.series, ...(r.fields.sourceNames?.series ?? [])].join("、") ||
            "未关联系列"}
        </p>
        <p className="ig-muted">{r.relativePath}</p>
        <MoveStatus row={r} />
        <p>{r.fields.summary || "暂无简介"}</p>
        <DraftCoverage row={r} />
        {r.lookup?.candidate && compare && (
          <Button variant="ghost" size="sm" onClick={compare}>
            核对来源字段
          </Button>
        )}
        <div className="ig-gaps">
          {problem && <span className="ig-error">{issueLabels[problem]}</span>}
        </div>
      </div>
      <Button
        size="sm"
        href={"#draft/" + r.id}
        onClick={(e: MouseEvent<HTMLAnchorElement>) => {
          e.preventDefault();
          edit();
        }}
      >
        修改 ↗
      </Button>
    </article>
  );
}

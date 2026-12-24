import { Button, Card } from "@video-x/glass-ui";
import { goToIntake } from "../../app/AdminRoute";
import { moveDestination } from "../storage/StoragePicker";
import { FileLocations } from "./FileLocations";
import type { Row } from "./queueModel";
import { IntakeCover } from "./ReviewCard";

export function BatchRecords({
  rows,
  toMedia,
}: {
  rows: Row[];
  toMedia: (id: string) => void;
}) {
  return (
    <Card ariaLabel="录入记录">
      <ul className="intake-batches intake-records">
        {rows.map((row) => {
          const mediaId = row.publishedMediaId;
          const moved =
            row.move?.directory && row.move.source ? row.move : null;
          return (
            <li key={row.id}>
              <div className="record-film">
                <IntakeCover row={row} />
                <div className="batch-sample">
                  <strong title={row.fields.title}>{row.fields.title}</strong>
                  <small>
                    {[row.fields.identifier, row.categoryName]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </div>
              </div>
              <FileLocations
                sourceLabel={moved ? "原文件" : "视频文件"}
                source={<span>{moved?.source || row.relativePath}</span>}
                target={moved && <span>{moveDestination(moved)}</span>}
              />
              {mediaId ? (
                <Button size="sm" onClick={() => toMedia(mediaId)}>
                  打开作品
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => goToIntake("batch/" + row.batchId)}
                >
                  继续处理
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

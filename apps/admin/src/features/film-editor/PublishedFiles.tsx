import { useRef, useState } from "react";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { useQueryClient } from "@tanstack/react-query";
import { Badge, Button, ErrorNotice, SectionHeader } from "@video-x/ui";
import { VideoFacts } from "./EditionComparison";
import { FilmEditorModal } from "./EditorParts";
import { StudioIcon } from "../../shared/StudioIcon";

type Edition = Schemas["EditionInfo"];
const checks: Record<Schemas["EditionCheck"]["status"], string> = {
  present: "检测通过，已读取文件的音视频信息。",
  offline: "媒体盘离线或身份无法核实。",
  missing: "媒体盘在线，登记路径下找不到文件。",
  changed: "路径上的文件已变更，请核对后使用替换文件。",
  probe_failed: "找到了文件，但无法读取可用的视频流。",
  unreadable: "无法读取登记的文件，请检查路径和权限。",
};
const badgeTone = (tone?: string) =>
  tone === "positive"
    ? "success"
    : tone === "attention"
      ? "warning"
      : "neutral";
const fileStatuses: Record<string, { label: string; tone?: string }> = {
  present: { label: "在线", tone: "positive" },
  missing: { label: "文件缺失", tone: "attention" },
  offline: { label: "盘离线", tone: "attention" },
  changed: { label: "内容有变化", tone: "attention" },
  probe_failed: { label: "检测失败", tone: "attention" },
  unreadable: { label: "文件无法读取", tone: "attention" },
};

export function PublishedFiles({
  media,
  dirty,
  dateRequired,
  publishing,
  fixDate,
  append,
  replace,
}: {
  media: Schemas["MediaDetail"];
  dirty: boolean;
  dateRequired: boolean;
  publishing: boolean;
  fixDate: () => void;
  append: () => void;
  replace: (edition: Edition) => void;
}) {
  const cache = useQueryClient();
  const [activity, setActivity] = useState<{
    id: string;
    action: "check" | "restore" | "default";
  }>();
  const [defaultFeedback, setDefaultFeedback] = useState<{
    text: string;
    error?: boolean;
  }>();
  const [restoring, setRestoring] = useState<Edition>();
  const [restored, setRestored] = useState(false);
  const [messages, setMessages] = useState<
    Record<string, { text: string; tone: string }>
  >({});
  const [restoreError, setRestoreError] = useState("");
  const [expanded, setExpanded] = useState(new Set<string>());
  const editions = media.editions ?? [];
  async function maintain(edition: Edition, action: "check" | "restore") {
    if (!edition.revision || activity) return;
    setActivity({ id: edition.id, action });
    setRestoreError("");
    setRestored(false);
    const params = { path: { id: media.id, editionId: edition.id } };
    const body = { expectedRevision: edition.revision };
    const update = (text: string, tone: string) =>
      setMessages((current) => ({ ...current, [edition.id]: { text, tone } }));
    try {
      if (action === "check") {
        update("正在检测文件…", "");
        const result = await unwrap(
          api.POST("/api/media/{id}/editions/{editionId}/check", {
            params,
            body,
          }),
        );
        update(
          checks[result.status],
          result.status === "present" ? "positive" : "attention",
        );
      } else {
        const result = await unwrap(
          api.POST("/api/media/{id}/editions/{editionId}/restore", {
            params,
            body,
          }),
        );
        setExpanded((current) => new Set([...current, result.id]));
        setRestoring(undefined);
        setRestored(true);
      }
      await cache.invalidateQueries();
    } catch (error) {
      const message = (error as Error).message;
      if (action === "restore") setRestoreError(message);
      else update(message, "attention");
    } finally {
      setActivity(undefined);
    }
  }

  async function makeDefault(edition: Edition) {
    if (activity || dirty || publishing || !media.revision) return false;
    setActivity({ id: edition.id, action: "default" });
    setDefaultFeedback(undefined);
    try {
      const detail = await unwrap(
        api.POST("/api/media/{id}/editions/{editionId}/default", {
          params: { path: { id: media.id, editionId: edition.id } },
          body: { expectedRevision: media.revision },
        }),
      );
      cache.setQueryData(["editor", media.id], detail);
      await cache.invalidateQueries();
      setDefaultFeedback({ text: "默认播放已设为「" + edition.name + "」。" });
      return true;
    } catch (error) {
      setDefaultFeedback({ text: (error as Error).message, error: true });
      void cache.invalidateQueries();
      return false;
    } finally {
      setActivity(undefined);
    }
  }

  return (
    <div className="editor-versions">
      <SectionHeader
        title="播放版本"
        count={editions.length}
        action={
          <Button
            size="sm"
            variant="primary"
            icon={<StudioIcon name="plus" />}
            disabled={dirty || dateRequired || publishing || !!activity}
            onClick={append}
          >
            追加版本
          </Button>
        }
      />
      {(dateRequired || dirty) && (
        <div className="editor-notice" data-tone="attention">
          {dateRequired
            ? "追加版本前请补齐发行日期并保存。"
            : "先保存资料变更，再维护播放版本。"}
          {dateRequired && (
            <Button size="sm" variant="ghost" onClick={fixDate}>
              补全发行日期
            </Button>
          )}
        </div>
      )}
      {restored && (
        <p className="editor-notice" role="status" data-tone="positive">
          已恢复原播放文件。
        </p>
      )}
      {defaultFeedback && (
        <p
          className="editor-notice"
          role={defaultFeedback.error ? "alert" : "status"}
          data-tone={defaultFeedback.error ? "attention" : "positive"}
        >
          {defaultFeedback.text}
        </p>
      )}
      {editions.length ? (
        <ul className="editor-version-list" aria-label="播放版本">
          {editions.map((edition) => {
            const open = expanded.has(edition.id);
            return (
              <EditionCard
                key={edition.id}
                edition={edition}
                status={
                  fileStatuses[edition.availability] ?? { label: "待检查" }
                }
                open={open}
                message={messages[edition.id]}
                busy={activity?.id === edition.id}
                canMaintain={
                  !!edition.revision && edition.partCount === 1 && !activity
                }
                canReplace={!dirty && !publishing}
                canDefault={
                  !dirty && !publishing && !activity && !!media.revision
                }
                makeDefault={() => makeDefault(edition)}
                check={() => void maintain(edition, "check")}
                replace={() => replace(edition)}
                restore={() => {
                  setRestoreError("");
                  setRestoring(edition);
                }}
                toggle={() =>
                  setExpanded((current) => {
                    const next = new Set(current);
                    if (open) next.delete(edition.id);
                    else next.add(edition.id);
                    return next;
                  })
                }
              />
            );
          })}
        </ul>
      ) : (
        <p className="editor-list-empty">尚未绑定播放文件</p>
      )}
      {restoring?.replacedEdition && (
        <FilmEditorModal
          title="恢复原播放文件"
          close={() => !activity && setRestoring(undefined)}
        >
          <div className="edition-restore">
            <p>
              系统会先检测原文件。通过后，「{restoring.replacedEdition.name}
              」将重新出现在播放列表中。
            </p>
            <p className="edition-restore-path">
              {restoring.replacedEdition.filename}
            </p>
            <p>
              当前版本的文件和进度会保留
              {restoring.isDefault ? "，默认播放会切回原版本" : ""}。
            </p>
            <ErrorNotice error={restoreError} />
            <footer className="edition-actions">
              <Button
                variant="ghost"
                disabled={!!activity}
                onClick={() => setRestoring(undefined)}
              >
                取消
              </Button>
              <Button
                variant="primary"
                disabled={!!activity}
                onClick={() => void maintain(restoring, "restore")}
              >
                {activity ? "正在检测并恢复…" : "确认恢复"}
              </Button>
            </footer>
          </div>
        </FilmEditorModal>
      )}
    </div>
  );
}

function EditionCard({
  edition,
  status,
  open,
  toggle,
  busy,
  message,
  canMaintain,
  canReplace,
  canDefault,
  makeDefault,
  check,
  replace,
  restore,
}: {
  edition: Schemas["EditionInfo"];
  status: { label: string; tone?: string };
  open: boolean;
  toggle: () => void;
  busy: boolean;
  message?: { text: string; tone: string };
  canMaintain: boolean;
  canReplace: boolean;
  canDefault: boolean;
  makeDefault: () => Promise<boolean>;
  check: () => void;
  replace: () => void;
  restore: () => void;
}) {
  const path = edition.filename || "";
  const dimensions =
    edition.width && edition.height
      ? edition.width + " × " + edition.height
      : "";
  const name = path.split("/").at(-1);
  const resolution =
    edition.height === 2160
      ? "4K"
      : edition.height
        ? edition.height + "p"
        : "未知";
  const showResolution = !dimensions || edition.name !== resolution;
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <li className="editor-version-card">
      <div className="editor-version-summary">
        <div className="editor-version-title">
          <h3 tabIndex={-1} ref={heading}>
            {edition.name}
          </h3>
          {edition.isDefault && <Badge tone="accent">默认播放</Badge>}
          <Badge tone={badgeTone(status.tone)} dot>
            {status.label}
          </Badge>
          {showResolution && <span>{resolution}</span>}
          {dimensions && (
            <span className="editor-version-dimensions">{dimensions}</span>
          )}
        </div>
        <div className="editor-version-actions">
          {!edition.isDefault && (
            <Button
              size="sm"
              variant="secondary"
              disabled={!canDefault}
              aria-label={edition.name + "设为默认播放"}
              onClick={async () => {
                if (await makeDefault()) heading.current?.focus();
              }}
            >
              设为默认
            </Button>
          )}
          {path && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={edition.name + "文件详情"}
              aria-expanded={open}
              onClick={toggle}
            >
              {open ? "收起" : "详情"}
            </Button>
          )}
        </div>
      </div>
      <p className="editor-version-file">{name || "—"}</p>
      {open && (
        <div className="editor-version-path">
          <div className="edition-maintenance">
            <dl>
              <VideoFacts data={edition} />
              <div className="edition-file-path">
                <dt>媒体相对路径</dt>
                <dd>{path}</dd>
              </div>
            </dl>
            <div className="edition-maintenance-actions">
              <Button
                size="sm"
                variant="secondary"
                disabled={!canMaintain}
                onClick={check}
              >
                {busy ? "处理中…" : "重新检测"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={!canMaintain || !canReplace}
                onClick={replace}
              >
                替换文件
              </Button>
              {edition.replacedEdition && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!canMaintain || !canReplace}
                  onClick={restore}
                >
                  恢复原文件
                </Button>
              )}
            </div>
            {(edition.partCount ?? 1) > 1 && (
              <p>该版本包含多个文件，暂不可执行单文件维护。</p>
            )}
            {message && (
              <p
                role="status"
                className="editor-notice"
                data-tone={message.tone}
              >
                {message.text}
              </p>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

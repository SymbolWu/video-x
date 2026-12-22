import { useLayoutEffect, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Alert, Button, Icon, Tag, Modal } from "@video-x/glass-ui";
import { EditorError } from "./EditorParts";
import { ReplaceEdition } from "./ReplaceEdition";
import { AppendEdition } from "./AppendEdition";
import { useCommonSections } from "./CommonFields";
import { EpisodeList, type EpisodeOrigin } from "./EpisodeList";
import {
  checkFields,
  Frame,
  sectionId,
  useLeaveGuard,
  type FieldIssue,
  type Fields,
  type SaveStatus,
  EditorSkeleton,
} from "./FilmWorkspace";
import { PublishedFiles } from "./PublishedFiles";
import { EditorAside } from "./EditorAside";
import { FilmPreview } from "./FilmPreview";
import { useEditionPublication } from "./useEditionPublication";
import { viewerFilmHref } from "../../app/viewer-link";

type Media = Schemas["MediaDetail"];
type EditorNavigation = {
  restoredEpisode?: EpisodeOrigin;
  restoreVersions: boolean;
  inEpisode: boolean;
  openEpisode: (id: string) => void;
  openIntake: () => void;
};

function fields(m: Media): Fields {
  return {
    title: m.title,
    summary: m.summary,
    notes: m.notes,
    identifier: m.identifier ?? null,
    releaseDate: m.releaseDate ?? null,
    releaseYear: m.releaseYear,
    categoryId: m.categoryId,
    supportsChinese: m.supportsChinese,
    posterId: m.posterId,
    backdropId: m.backdropId,
    stillIds: m.stillIds ?? [],
    actorIds: m.actors.map((p) => p.id),
    directorIds: (m.directors ?? []).map((p) => p.id),
    franchiseIds: m.franchises.map((p) => p.id),
    tagIds: m.tagIds ?? [],
    studioIds: m.studioIds ?? [],
  };
}

export function PublishedWorkspace({
  id,
  categories,
  back,
  navigation,
}: {
  id: string;
  categories: Schemas["Category"][];
  back: () => void;
  navigation: EditorNavigation;
}) {
  const result = useQuery({
    queryKey: ["editor", id],
    queryFn: () =>
      unwrap(api.GET("/api/media/{id}", { params: { path: { id } } })),
  });
  if (!result.data) {
    const backButton = (
      <Button onClick={back}>
        ← {navigation.inEpisode ? "返回分集列表" : "返回资料列表"}
      </Button>
    );
    return result.isPending ? (
      <EditorSkeleton
        label="正在读取作品"
        previewTitle="观看端预览"
        back={backButton}
      />
    ) : (
      <>
        {backButton}
        <EditorError error={result.error} />
        <Button
          disabled={result.isFetching}
          onClick={() => void result.refetch()}
        >
          重新读取影片
        </Button>
      </>
    );
  }
  return (
    <Editor
      key={id}
      m={result.data}
      categories={categories}
      back={back}
      navigation={navigation}
    />
  );
}

function Editor({
  m,
  categories,
  back,
  navigation,
}: {
  m: Media;
  categories: Schemas["Category"][];
  back: () => void;
  navigation: EditorNavigation;
}) {
  const cache = useQueryClient();
  const [base, setBase] = useState(m);
  const [d, set] = useState(() => fields(m));
  const [saving, busy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, fail] = useState("");
  const [issue, setIssue] = useState<FieldIssue | null>(null);
  const [saved, didSave] = useState(false);
  const [filePicker, setFilePicker] = useState<true | Schemas["EditionInfo"]>();
  const [episodeIds, reorder] = useState((m.episodes ?? []).map((e) => e.id));
  const group = m.kind === "group";

  const episodeChanges =
    episodeIds.join(",") !== (base.episodes ?? []).map((e) => e.id).join(",");
  const original = fields(base);
  const dirty =
    JSON.stringify(d) !== JSON.stringify(original) || episodeChanges;
  const locked = saving || uploading;
  const canLeave = useLeaveGuard(dirty || locked, locked);
  const { publication, progress, track, retry, retrying, retryError } =
    useEditionPublication(
      m.id,
      m.pendingEdition ??
        (m.pendingReplacementId
          ? { id: m.pendingReplacementId, replacement: true }
          : null),
    );

  useLayoutEffect(() => {
    if (!navigation.restoreVersions || group) return;
    document
      .getElementById(sectionId("editions"))
      ?.scrollIntoView({ block: "start" });
    document
      .querySelector<HTMLButtonElement>("#append-version:enabled")
      ?.focus({ preventScroll: true });
  }, [navigation.restoreVersions, group]);

  function adopt(next: Media) {
    setBase(next);
    set(fields(next));
    reorder((next.episodes ?? []).map((e) => e.id));
  }

  useEffect(() => {
    if (!dirty && !locked && m.revision !== base.revision) adopt(m);
  }, [m, base.revision, dirty, locked]);

  const initialItems = Object.fromEntries(
    [
      ...[...base.actors, ...(base.directors ?? [])].map((p) => ({
        id: p.id,
        name: p.fullName,
        art: p.portraitId,
      })),
      ...base.franchises.map((f) => ({
        id: f.id,
        name: f.name,
        art: f.coverId,
      })),
    ].map((item) => [item.id, item]),
  );
  function patch(change: Partial<Fields>) {
    set((old) => ({ ...old, ...change }));
    didSave(false);
    fail("");
    setIssue((previous) =>
      previous && previous.field in change ? null : previous,
    );
  }
  function reset() {
    if (locked || !dirty) return;
    Modal.confirm({
      title: "重置影片资料？",
      content: "将放弃当前修改，恢复为上次保存的内容。",
      okText: "确认重置",
      danger: true,
      onOk: () => {
        set(fields(base));
        reorder((base.episodes ?? []).map((e) => e.id));
        didSave(false);
        fail("");
        setIssue(null);
      },
    });
  }
  async function save() {
    if (locked || !dirty) return;
    const invalid = checkFields(d, original);
    if (invalid) {
      setIssue(invalid);
      return;
    }
    busy(true);
    fail("");
    setIssue(null);
    didSave(false);
    try {
      const params = { path: { id: m.id } };
      const payload: Schemas["MediaPatch"] = {
        expectedRevision: base.revision,
        ...(d.releaseDate || original.releaseDate
          ? { releaseDate: d.releaseDate ?? null }
          : {}),
      };
      for (const key of [
        "title",
        "summary",
        "notes",
        "identifier",
        "categoryId",
        "supportsChinese",
        "posterId",
        "backdropId",
        "stillIds",
        "actorIds",
        "directorIds",
        "franchiseIds",
        "tagIds",
        "studioIds",
      ] as const) {
        if (JSON.stringify(d[key]) !== JSON.stringify(original[key]))
          Object.assign(payload, { [key]: d[key] });
      }
      if (episodeChanges) payload.episodeOrder = episodeIds;
      const saved = await unwrap(
        api.PATCH("/api/media/{id}", { params, body: payload }),
      );
      adopt(saved);
      cache.setQueryData(["editor", m.id], saved);
      void cache.invalidateQueries();
      didSave(true);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      busy(false);
    }
  }

  const status: SaveStatus = saving
    ? { text: "正在保存资料…" }
    : uploading
      ? { text: "正在上传图片…" }
      : error
        ? { error, title: "保存失败，修改已保留" }
        : issue
          ? { text: "请补齐必填项", tone: "attention" }
          : dirty
            ? { text: "有未保存修改", tone: "attention" }
            : saved
              ? { text: "已保存", tone: "positive" }
              : { text: "尚无修改" };
  const categoryName =
    categories.find((category) => category.id === d.categoryId)?.name ??
    "未分类";
  const editionCount = base.editions?.length ?? 0;
  const episodeCount = base.episodes?.length ?? 0;
  const facts = [
    {
      label: group ? "分集" : "播放版本",
      value: group ? episodeCount + " 集" : editionCount + " 个",
    },
    { label: "演员", value: d.actorIds.length + " 位" },
    { label: "资料版本", value: "r" + base.revision },
  ];
  const kindLabel = group ? "分集容器" : m.kind === "episode" ? "单集" : null;
  const metaDetail = [
    m.special && "特辑 · " + m.special.title,
    kindLabel,
    d.releaseDate ?? d.releaseYear,
    group ? episodeCount + " 集" : editionCount + " 个版本",
  ]
    .filter(Boolean)
    .join(" · ");
  const { sections: common } = useCommonSections({
    d,
    patch,
    categories,
    initialItems,
    legacyYear: base.releaseDate ? null : base.releaseYear,
    issue,
    onUploading: setUploading,
    sources: (base.editions ?? []).flatMap((edition) => {
      const revision = edition.revision;
      if (!revision) return [];
      const count = edition.partCount ?? 1;
      return Array.from({ length: count }, (_, i) => ({
        label:
          edition.name +
          (edition.isDefault ? " · 默认" : "") +
          (count > 1 ? " · 第 " + (i + 1) + " 段" : ""),
        source: {
          kind: "edition" as const,
          id: edition.id,
          revision,
          part: i + 1,
        },
      }));
    }),
  });
  return (
    <Frame
      stillCount={d.stillIds?.length ?? 0}
      actionsLabel="影片资料操作"
      title={d.title || m.title}
      identifier={d.identifier}
      metaDetail={metaDetail}
      poster={d.posterId || d.backdropId}
      backLabel={navigation.inEpisode ? "返回分集列表" : "返回资料列表"}
      back={() => {
        if (canLeave()) back();
      }}
      status={status}
      issue={issue}
      locked={locked}
      headerActions={
        !group && (
          <Button
            href={viewerFilmHref(m.id)}
            target="_blank"
            rel="noreferrer"
            icon={<Icon name="eye" />}
            variant="link"
          >
            预览
          </Button>
        )
      }
      aside={
        <EditorAside
          title="观看端预览"
          badge={
            <Tag tone="success" dot variant="status">
              已发布
            </Tag>
          }
          fields={d}
          category={categoryName}
          facts={facts}
        >
          <FilmPreview
            title={d.title || m.title}
            fields={d}
            category={categoryName}
          />
        </EditorAside>
      }
      actions={
        <>
          <Button
            icon={<Icon name="refresh" />}
            onClick={reset}
            disabled={locked || !dirty}
          >
            重置
          </Button>
          <Button
            variant="primary"
            icon={<Icon name="check" />}
            loading={saving}
            disabled={locked || !dirty}
            onClick={() => void save()}
          >
            {saving ? "保存中…" : "保存资料"}
          </Button>
        </>
      }
      sections={{
        ...common,
        episodes: group && (
          <EpisodeList
            episodes={base.episodes ?? []}
            ids={episodeIds}
            restored={navigation.restoredEpisode}
            onOpen={(id) => {
              if (canLeave()) navigation.openEpisode(id);
            }}
            onReorder={(ids) => {
              fail("");
              didSave(false);
              reorder(ids);
            }}
          />
        ),
        editions: !group && (
          <>
            {publication?.state === "running" && (
              <Alert>
                {publication.replacement
                  ? "正在核验并替换文件…"
                  : "正在整理并发布新版本…"}{" "}
                <Button href="#jobs">查看后台任务</Button>
              </Alert>
            )}
            {progress.isError && publication?.state === "running" && (
              <Alert tone="warning">
                读取整理进度失败。{" "}
                <Button type="button" onClick={() => void progress.refetch()}>
                  重试
                </Button>
              </Alert>
            )}
            {publication?.state === "done" && (
              <Alert tone="success">
                {publication.replacement ? "播放文件已替换" : "新版本已发布"}
              </Alert>
            )}
            {publication?.state === "failed" && (
              <Alert tone="danger">
                <span>
                  {publication.replacement && "替换未完成，原绑定已保留。"}
                  {retryError || publication.error}
                </span>
                {publication.retryable && (
                  <Button
                    type="button"
                    disabled={retrying || dirty}
                    onClick={() => void retry()}
                  >
                    {retrying ? "正在重试…" : "重试整理"}
                  </Button>
                )}
                {!publication.replacement && (
                  <Button href="#jobs">查看后台任务</Button>
                )}
              </Alert>
            )}
            <PublishedFiles
              media={m}
              dirty={dirty}
              publishing={publication?.state === "running"}
              append={() => setFilePicker(true)}
              replace={setFilePicker}
            />
            {filePicker === true && (
              <AppendEdition
                media={m}
                close={() => setFilePicker(undefined)}
                openIntake={navigation.openIntake}
                done={(row) => {
                  setFilePicker(undefined);
                  track(row);
                }}
              />
            )}
            {filePicker && filePicker !== true && (
              <ReplaceEdition
                key={filePicker.id}
                mediaId={m.id}
                previous={filePicker}
                close={() => setFilePicker(undefined)}
                done={(row) => {
                  setFilePicker(undefined);
                  track(row);
                }}
              />
            )}
          </>
        ),
      }}
    />
  );
}

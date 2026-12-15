import { useLayoutEffect, useRef, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Alert, Button, Icon, Spinner, Modal } from "@video-x/glass-ui";
import { EditorError } from "./EditorParts";
import { validReleaseDate } from "@video-x/ui";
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
  type Tab,
} from "./FilmWorkspace";
import { PublishedFiles } from "./PublishedFiles";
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
    return (
      <>
        <Button onClick={back}>
          ← {navigation.inEpisode ? "返回分集列表" : "返回资料列表"}
        </Button>
        {result.isPending ? (
          <Spinner label="正在读取作品…" />
        ) : (
          <>
            <EditorError error={result.error} />
            <Button
              type="button"
              disabled={result.isFetching}
              onClick={() => void result.refetch()}
            >
              重新读取影片
            </Button>
          </>
        )}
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
  const [section, tab] = useState<Tab>(
    navigation.restoredEpisode && m.kind === "group"
      ? "episodes"
      : navigation.restoreVersions && m.kind !== "group"
        ? "versions"
        : "basic",
  );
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
  const initialRestore = useRef(navigation.restoredEpisode);
  const restored = useRef(false);

  useLayoutEffect(() => {
    if (
      navigation.restoreVersions &&
      !restored.current &&
      section === "versions"
    ) {
      document
        .querySelector<HTMLButtonElement>("#append-version:enabled")
        ?.focus({ preventScroll: true });
      restored.current = true;
    }
  }, [navigation.restoreVersions, section]);

  useEffect(() => {
    if (navigation.restoreVersions && !group) {
      document
        .getElementById(sectionId("versions"))
        ?.scrollIntoView({ block: "start" });
    }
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
  function goToDate() {
    tab("basic");
    setIssue({ field: "releaseDate", message: "请填写完整有效的发行日期。" });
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
    const invalid = checkFields(d);
    if (invalid) {
      tab("basic");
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
        releaseDate: d.releaseDate!,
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
        ? { text: "保存失败，修改已保留", tone: "attention" }
        : issue
          ? { text: "请补齐必填项", tone: "attention" }
          : dirty
            ? { text: "有未保存修改", tone: "attention" }
            : saved
              ? { text: "已保存", tone: "positive" }
              : { text: "暂无未保存修改", idle: true };
  const categoryName =
    categories.find((category) => category.id === d.categoryId)?.name ??
    "未分类";
  const editionCount = base.editions?.length ?? 0;
  const episodeCount = base.episodes?.length ?? 0;
  const facts = [
    { label: "编号", value: d.identifier || "—" },
    { label: "发行日期", value: d.releaseDate || "未填写" },
    { label: "主分类", value: categoryName },
    {
      label: "中文资料",
      value:
        d.supportsChinese == null
          ? "未标注"
          : d.supportsChinese
            ? "支持"
            : "不支持",
    },
    {
      label: group ? "分集" : "播放版本",
      value: group ? episodeCount + " 集" : editionCount + " 个",
    },
    { label: "演员", value: d.actorIds.length + " 位" },
    { label: "资料版本", value: "r" + base.revision },
  ];
  const kindLabel = group ? "分集容器" : m.kind === "episode" ? "单集" : null;
  const metaDetail = [
    kindLabel,
    d.releaseDate ?? base.releaseYear,
    group ? episodeCount + " 集" : editionCount + " 个版本",
  ]
    .filter(Boolean)
    .join(" · ");
  const common = useCommonSections({
    d,
    patch,
    categories,
    initialItems,
    legacyYear: base.releaseDate ? null : base.releaseYear,
    issue,
    onUploading: setUploading,
  });
  return (
    <Frame
      tab={section}
      stillCount={d.stillIds?.length ?? 0}
      select={(next) => {
        initialRestore.current = undefined;
        tab(next);
      }}
      title={d.title || m.title}
      identifier={d.identifier}
      metaDetail={metaDetail}
      poster={d.posterId || d.backdropId}
      backLabel={navigation.inEpisode ? "返回分集列表" : "返回资料列表"}
      back={() => {
        if (canLeave()) back();
      }}
      status={status}
      error={error}
      issue={issue}
      locked={locked}
      previewHref={!group ? viewerFilmHref(m.id) : undefined}
      onReset={reset}
      canReset={dirty}
      aside={
        <FilmPreview
          title={d.title || m.title}
          identifier={d.identifier}
          summary={d.summary}
          poster={d.posterId}
          backdrop={d.backdropId}
          year={d.releaseYear}
          category={categoryName}
          tagCount={(d.tagIds ?? []).length}
          facts={facts}
        />
      }
      actions={
        <Button
          variant="primary"
          icon={<Icon name="check" />}
          loading={saving}
          disabled={locked || !dirty}
          onClick={() => void save()}
        >
          {saving ? "保存中…" : "保存资料"}
        </Button>
      }
      sections={{
        ...common,
        episodes: group && (
          <EpisodeList
            episodes={base.episodes ?? []}
            ids={episodeIds}
            restored={initialRestore.current}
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
        versions: !group && (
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
              dateRequired={!validReleaseDate(d.releaseDate)}
              publishing={publication?.state === "running"}
              fixDate={goToDate}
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

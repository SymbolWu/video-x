import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Checkbox,
  Drawer,
  Field,
  Icon,
  Input,
  Modal,
  SearchField,
} from "@video-x/glass-ui";
import { api, ApiError, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Art } from "../../shared/Art";
import { CollectionCover } from "./CollectionShelf";

type DialogProps = {
  desktop: boolean;
  close: () => void;
};

function CollectionOverlay({
  desktop,
  close,
  title,
  children,
  footer,
  width,
}: DialogProps & {
  title: string;
  width: number;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return desktop ? (
    <Modal open title={title} width={width} onClose={close} footer={footer}>
      {children}
    </Modal>
  ) : (
    <Drawer
      open
      placement="bottom"
      title={title}
      onClose={close}
      footer={footer}
    >
      {children}
    </Drawer>
  );
}

function CreateFolder({
  desktop,
  close,
  onCreated,
}: DialogProps & { onCreated: () => void }) {
  const cache = useQueryClient();
  const [name, setName] = useState("");
  const create = useMutation({
    mutationFn: () =>
      unwrap(api.POST("/api/collections", { body: { name: name.trim() } })),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ["folders"] });
      void cache.invalidateQueries({ queryKey: ["browse-facts"] });
      void cache.invalidateQueries({ queryKey: ["collection-options"] });
    },
  });
  return (
    <CollectionOverlay
      width={480}
      title="新建收藏夹"
      desktop={desktop}
      close={() => {
        if (!create.isPending) close();
      }}
    >
      <form
        className="vx-create-folder"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim() || create.isPending) return;
          create.mutate(undefined, {
            onSuccess: () => {
              onCreated();
              close();
            },
          });
        }}
      >
        <Field
          label="名称"
          htmlFor="vx-new-folder-name"
          error={create.error?.message}
        >
          <Input
            id="vx-new-folder-name"
            required
            autoFocus
            data-autofocus
            maxLength={120}
            value={name}
            disabled={create.isPending}
            aria-invalid={create.isError}
            aria-describedby={
              create.isError ? "vx-new-folder-name-description" : undefined
            }
            onChange={(event) => {
              setName(event.target.value);
              if (create.isError) create.reset();
            }}
          />
        </Field>
        <Button
          type="submit"
          variant="primary"
          loading={create.isPending}
          disabled={!name.trim()}
        >
          创建
        </Button>
      </form>
    </CollectionOverlay>
  );
}

export function CollectionDialogs({
  film,
  desktop,
  close,
  onCreated,
}: DialogProps & { film: Schemas["Media"] | null; onCreated: () => void }) {
  const cache = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const options = useQuery({
    queryKey: ["collection-options", film?.id],
    enabled: !!film,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/media/{id}/collections", {
          params: { path: { id: film!.id } },
          signal,
        }),
      ),
  });
  const folders = options.data ?? [];
  const keyword = search.trim().toLocaleLowerCase();
  const visible = folders.filter((folder) =>
    [folder.name, folder.description].some((text) =>
      text?.toLocaleLowerCase().includes(keyword),
    ),
  );
  const changes = folders.flatMap((folder) => {
    const included = draft[folder.id];
    return included === undefined || included === folder.included
      ? []
      : [
          {
            collectionId: folder.id,
            included,
            expectedRevision: folder.revision,
          },
        ];
  });
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH("/api/media/{id}/collections", {
          params: { path: { id: film!.id } },
          body: { changes },
        }),
      ),
    onSuccess: () => {
      void cache.invalidateQueries({
        predicate: (query) => query.queryKey[0] !== "collection-options",
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "REVISION_CONFLICT")
        void options.refetch();
    },
  });

  if (!film || creating)
    return (
      <CreateFolder
        desktop={desktop}
        close={film ? () => setCreating(false) : close}
        onCreated={onCreated}
      />
    );

  function dismiss() {
    if (!save.isPending) close();
  }

  const footer = (
    <div className="vx-collector-foot">
      <span aria-live="polite">
        已选{" "}
        {folders.filter((folder) => draft[folder.id] ?? folder.included).length}{" "}
        个收藏夹
      </span>
      <Button variant="ghost" disabled={save.isPending} onClick={dismiss}>
        取消
      </Button>
      <Button
        variant="primary"
        loading={save.isPending}
        disabled={options.isFetching || !options.isSuccess}
        onClick={() => {
          if (changes.length) save.mutate(undefined, { onSuccess: close });
          else close();
        }}
      >
        保存
      </Button>
    </div>
  );
  return (
    <CollectionOverlay
      width={760}
      title="加入收藏夹"
      desktop={desktop}
      close={dismiss}
      footer={footer}
    >
      <div className="vx-collector">
        <div className="vx-collector-head">
          <Art id={film.backdropId ?? film.posterId} alt="" />
          <span>
            {film.title}
            {film.releaseYear ? ` · ${film.releaseYear}` : ""}
          </span>
        </div>
        <div className="vx-collector-tools">
          <SearchField
            autoFocus={desktop}
            label="搜索收藏夹"
            placeholder="搜索收藏夹"
            value={search}
            onValueChange={setSearch}
          />
          <Button
            disabled={save.isPending || options.isFetching}
            icon={<Icon name="plus" size={16} />}
            onClick={() => setCreating(true)}
          >
            新建收藏夹
          </Button>
        </div>
        {save.error && !options.error && (
          <Alert tone="danger">{save.error.message}</Alert>
        )}
        <div className="vx-collector-list">
          {options.error ? (
            <Alert
              tone="danger"
              action={
                <Button
                  loading={options.isFetching}
                  onClick={() => void options.refetch()}
                >
                  重试
                </Button>
              }
            >
              {options.error.message}
            </Alert>
          ) : options.isPending ? (
            <p role="status" className="vx-collection-empty">
              正在加载收藏夹…
            </p>
          ) : !visible.length ? (
            <p role="status" className="vx-collection-empty">
              {folders.length ? "没有匹配的收藏夹" : "还没有收藏夹"}
            </p>
          ) : (
            <div className="vx-collector-grid" role="group" aria-label="收藏夹">
              {visible.map((folder) => (
                <Checkbox
                  variant="card"
                  key={folder.id}
                  checked={draft[folder.id] ?? folder.included}
                  disabled={save.isPending}
                  onCheckedChange={(checked) => {
                    setDraft((previous) => ({
                      ...previous,
                      [folder.id]: checked,
                    }));
                    if (save.isError) save.reset();
                  }}
                  label={
                    <>
                      <CollectionCover folder={folder} />
                      <span className="vx-collector-meta">
                        <strong title={folder.name}>{folder.name}</strong>
                        <small>{folder.workCount} 部影片</small>
                      </span>
                    </>
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </CollectionOverlay>
  );
}

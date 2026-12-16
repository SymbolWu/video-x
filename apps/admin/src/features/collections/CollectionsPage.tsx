import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Field,
  Icon,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  Textarea,
} from "@video-x/glass-ui";
import { RecordDescription } from "../catalog/RecordCatalog";
import "./collections.css";

type Folder = Schemas["ManagementCollection"];

function CollectionCover({ record }: { record: Folder }) {
  const [failed, setFailed] = useState<string[]>([]);
  const covers = record.coverIds.filter((id) => !failed.includes(id));
  return (
    <span className="record-art montage collection-cover" aria-hidden="true">
      {covers.length ? (
        covers.map((id, index) => (
          <img
            key={id + index}
            src={"/api/art/" + id}
            alt=""
            loading="lazy"
            onError={() => setFailed((prev) => [...prev, id])}
          />
        ))
      ) : (
        <Icon name="folderRounded" size={32} />
      )}
    </span>
  );
}

export function CollectionGrid({
  records,
  remember,
}: {
  records?: Folder[];
  remember: (id: string) => void;
}) {
  return (
    <div className="record-grid collection-grid">
      {records ? (
        records.map((record) => (
          <a
            key={record.id}
            id={"catalog-" + record.id}
            href={"#collections/" + record.id}
            title={record.name}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey)
                remember(record.id);
            }}
          >
            <CollectionCover record={record} />
            <div className="collection-caption">
              <h3>{record.name}</h3>
              <span>{record.workCount} 部</span>
            </div>
            {record.description && <p>{record.description}</p>}
          </a>
        ))
      ) : (
        <Skeleton rows={8} label="正在加载收藏夹" />
      )}
    </div>
  );
}

export function CollectionOverview({
  record,
  edit,
}: {
  record: Folder;
  edit: () => void;
}) {
  return (
    <section
      className="catalog-overview collection-overview"
      data-series
      aria-label="收藏夹资料"
    >
      <CollectionCover record={record} />
      <div className="catalog-profile-name">
        <small>收藏夹 · {record.workCount} 部影片</small>
        <PageHeader title={record.name} />
        {record.description && (
          <RecordDescription noun="收藏夹" text={record.description} />
        )}
      </div>
      <Button
        variant="ghost"
        icon={<Icon name="edit" size={15} />}
        onClick={edit}
      >
        编辑收藏夹
      </Button>
    </section>
  );
}

export function CollectionEditor({
  record,
  close,
}: {
  record?: Folder;
  close: () => void;
}) {
  const cache = useQueryClient();
  const [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget),
      body = {
        name: String(fields.get("name")).trim(),
        description: String(fields.get("description")).trim() || null,
      };
    if (!body.name) return fail("请填写收藏夹名称");
    setBusy(true);
    fail("");
    try {
      if (!record) await unwrap(api.POST("/api/collections", { body }));
      else
        await unwrap(
          api.PATCH("/api/manage/collections/{id}", {
            params: { path: { id: record.id } },
            body: { ...body, expectedRevision: record.revision },
          }),
        );
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["list", "collections"] }),
        record &&
          cache.invalidateQueries({
            queryKey: ["profile", "collection", record.id],
          }),
      ]);
      close();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title={record ? "编辑收藏夹" : "新建收藏夹"}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <form className="profile-editor glass-ui-controls" onSubmit={save}>
        <Field label="名称" htmlFor="collection-name" required>
          <Input
            id="collection-name"
            name="name"
            autoFocus
            required
            maxLength={120}
            defaultValue={record?.name ?? ""}
          />
        </Field>
        <Field label="说明" htmlFor="collection-description">
          <Textarea
            id="collection-description"
            name="description"
            rows={4}
            maxLength={10000}
            defaultValue={record?.description ?? ""}
          />
        </Field>
        {error && (
          <Alert tone="danger" title="保存失败">
            {error}
          </Alert>
        )}
        <div className="glass-actions">
          <Button variant="ghost" onClick={close} disabled={busy}>
            取消
          </Button>
          <Button variant="primary" type="submit" loading={busy}>
            保存
          </Button>
        </div>
      </form>
    </Modal>
  );
}

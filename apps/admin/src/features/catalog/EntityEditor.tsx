import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { UNSORTED_CATEGORY_ID } from "@video-x/contracts/category";
import { Select, ErrorNotice, Modal } from "@video-x/ui";
import { Artwork } from "../../shared/Artwork";
import { ActorEditor } from "./ActorEditor";
import type { Kind } from "../../app/AdminShell";
export function EntityEditor({
  kind,
  selected,
  categories,
  close,
}: {
  kind: Exclude<Kind, "media">;
  selected: Schemas["Person"] | Schemas["Franchise"] | null;
  categories: Schemas["Category"][];
  close: () => void;
}) {
  if (kind === "people")
    return (
      <ActorEditor
        person={selected && "fullName" in selected ? selected : null}
        categories={categories}
        close={close}
      />
    );
  return (
    <RecordEditor
      kind={kind}
      franchise={selected && "name" in selected ? selected : null}
      categories={categories}
      close={close}
    />
  );
}

function RecordEditor({
  kind,
  franchise,
  categories,
  close,
}: {
  kind: Exclude<Kind, "media" | "people">;
  franchise: Schemas["Franchise"] | null;
  categories: Schemas["Category"][];
  close: () => void;
}) {
  const client = useQueryClient();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [entityArt, setEntityArt] = useState<string | null | undefined>(
    undefined,
  );
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget),
      name = String(data.get("name")).trim(),
      categoryId = String(data.get("categoryId"));
    setBusy(true);
    setError("");
    try {
      if (kind === "franchises") {
        const body = {
          coverId: entityArt,
          name,
          categoryId,
          description: String(data.get("description")).trim() || null,
        };
        if (franchise)
          await unwrap(
            api.PATCH("/api/franchises/{id}", {
              params: { path: { id: franchise.id } },
              body: { ...body, expectedRevision: franchise.revision },
            }),
          );
        else await unwrap(api.POST("/api/franchises", { body }));
      } else await unwrap(api.POST("/api/categories", { body: { name } }));
      await client.invalidateQueries();
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={
        (franchise ? "编辑" : "新增") +
        (kind === "franchises" ? "系列" : "分类")
      }
      close={() => {
        if (!busy) close();
      }}
    >
      <form onSubmit={save}>
        {kind !== "categories" && (
          <Artwork
            label={"系列封面"}
            value={entityArt === undefined ? franchise?.coverId : entityArt}
            onChange={setEntityArt}
          />
        )}
        <label>
          名称
          <input
            autoFocus
            name="name"
            required
            maxLength={kind === "categories" ? 120 : 300}
            defaultValue={franchise?.name ?? ""}
          />
        </label>
        {kind === "franchises" && (
          <label>
            说明
            <textarea
              name="description"
              maxLength={10000}
              defaultValue={franchise?.description ?? ""}
            />
          </label>
        )}
        {kind !== "categories" && (
          <label>
            所属分类
            <Select
              label="所属分类"
              name="categoryId"
              defaultValue={
                franchise?.categoryId ??
                categories.find((c) => c.id === UNSORTED_CATEGORY_ID)?.id ??
                categories[0]?.id
              }
              required
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
          </label>
        )}
        <ErrorNotice error={error} />
        <div className="actions">
          <button type="button" onClick={close} disabled={busy}>
            取消
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "保存中…" : "保存资料"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { UNSORTED_CATEGORY_ID } from "@video-x/contracts/category";
import {
  Alert,
  Avatar,
  Button,
  Field,
  FilePicker,
  Icon,
  Input,
  Modal,
  Select,
  Textarea,
} from "@video-x/glass-ui";
import { MediaArtwork } from "@video-x/glass-ui/v2";
import { uploadArtwork } from "../../shared/Artwork";
import "./profile-editor.css";

export function ActorPortrait({
  id,
  name,
}: {
  id?: string | null;
  name: string;
}) {
  return (
    <div className="actor-portrait">
      <Avatar name={name || "演员"} size={64} />
      {id && (
        <MediaArtwork src={"/api/art/" + id} alt="演员头像" fit="contain" />
      )}
    </div>
  );
}

const genders = [
  { value: "unknown", label: "未知" },
  { value: "female", label: "女性" },
  { value: "male", label: "男性" },
  { value: "other", label: "其他" },
] as const;
type Gender = (typeof genders)[number]["value"];

export function ProfileEditor({
  kind,
  selected,
  categories,
  close,
}: {
  kind: "people" | "franchises";
  selected: Schemas["Person"] | Schemas["Franchise"] | null;
  categories: Schemas["Category"][];
  close: () => void;
}) {
  const client = useQueryClient();
  const actor = kind === "people";
  const person = selected && "fullName" in selected ? selected : null;
  const series = selected && "name" in selected ? selected : null;
  const [imageId, setImage] = useState<string | null>();
  const image =
    imageId === undefined ? (person?.portraitId ?? series?.coverId) : imageId;
  const [category, setCategory] = useState<string>();
  const categoryId =
    category ??
    selected?.categoryId ??
    categories.find((c) => c.id === UNSORTED_CATEGORY_ID)?.id ??
    categories[0]?.id;
  const [gender, setGender] = useState<Gender>(
    genders.find((g) => g.value === person?.gender)?.value ?? "unknown",
  );
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function upload([file]: File[]) {
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      setImage(await uploadArtwork(file));
    } catch (err) {
      setUploadError((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!categoryId || busy || uploading) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    if (!name) {
      setError("请填写" + (actor ? "常用名" : "系列名称"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (actor) {
        const body = {
          portraitId: imageId,
          categoryId,
          gender,
          fullName: name,
          detailedName: String(data.get("detailedName")).trim() || null,
        };
        if (person)
          await unwrap(
            api.PATCH("/api/people/{id}", {
              params: { path: { id: person.id } },
              body: { ...body, expectedRevision: person.revision },
            }),
          );
        else await unwrap(api.POST("/api/people", { body }));
      } else {
        const body = {
          coverId: imageId,
          categoryId,
          name,
          description: String(data.get("description")).trim() || null,
        };
        if (series)
          await unwrap(
            api.PATCH("/api/franchises/{id}", {
              params: { path: { id: series.id } },
              body: { ...body, expectedRevision: series.revision },
            }),
          );
        else await unwrap(api.POST("/api/franchises", { body }));
      }
      await client.invalidateQueries();
      close();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title={(selected ? "编辑" : "新增") + (actor ? "演员" : "系列")}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <form className="profile-editor glass-ui-controls" onSubmit={save}>
        <div className="profile-photo-field">
          {actor ? (
            <ActorPortrait id={image} name={person?.fullName ?? ""} />
          ) : (
            <div className="series-editor-cover">
              {image ? (
                <MediaArtwork
                  src={"/api/art/" + image}
                  alt="系列封面"
                  fit="contain"
                />
              ) : (
                <Icon name="film" size={24} />
              )}
            </div>
          )}
          <Field
            label={actor ? "演员头像" : "系列封面"}
            htmlFor="profile-photo"
            error={uploadError}
            hint="JPEG 或 PNG，最多 6 MiB"
          >
            <div className="profile-photo-actions">
              <FilePicker
                label={uploading ? "读取中…" : "选择图片"}
                accept="image/jpeg,image/png"
                disabled={busy || uploading}
                onFiles={upload}
                buttonProps={{
                  id: "profile-photo",
                  icon: <Icon name="folder" size={16} />,
                }}
              />
              {image && (
                <Button
                  variant="ghost"
                  disabled={busy || uploading}
                  onClick={() => {
                    setImage(null);
                    setUploadError("");
                  }}
                >
                  移除
                </Button>
              )}
            </div>
          </Field>
        </div>
        <Field
          label={actor ? "常用名" : "名称"}
          htmlFor="profile-name"
          required
        >
          <Input
            id="profile-name"
            name="name"
            autoFocus
            required
            maxLength={300}
            defaultValue={person?.fullName ?? series?.name ?? ""}
          />
        </Field>
        {actor ? (
          <Field label="详细名称" htmlFor="actor-full">
            <Input
              id="actor-full"
              name="detailedName"
              maxLength={300}
              defaultValue={person?.detailedName ?? ""}
            />
          </Field>
        ) : (
          <Field label="说明" htmlFor="series-description-input">
            <Textarea
              id="series-description-input"
              rows={4}
              name="description"
              maxLength={10000}
              defaultValue={series?.description ?? ""}
            />
          </Field>
        )}
        <div className={actor ? "actor-editor-options" : undefined}>
          {actor && (
            <Field label="性别" htmlFor="actor-gender">
              <Select
                label="性别"
                id="actor-gender"
                value={gender}
                options={genders}
                onValueChange={(value) => setGender(value as Gender)}
              />
            </Field>
          )}
          <Field label="所属分类" htmlFor="profile-category" required>
            <Select
              label="所属分类"
              id="profile-category"
              value={categoryId}
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              onValueChange={setCategory}
            />
          </Field>
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="glass-actions">
          <Button variant="ghost" onClick={close} disabled={busy}>
            取消
          </Button>
          <Button
            variant="primary"
            type="submit"
            loading={busy}
            disabled={uploading || !categoryId}
          >
            {busy ? "保存中…" : "保存资料"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

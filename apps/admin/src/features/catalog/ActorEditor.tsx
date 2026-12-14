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
} from "@video-x/glass-ui";
import { MediaArtwork } from "@video-x/glass-ui/v2";
import { uploadArtwork } from "../../shared/Artwork";
import "./actor-editor.css";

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

export function ActorEditor({
  person,
  categories,
  close,
}: {
  person: Schemas["Person"] | null;
  categories: Schemas["Category"][];
  close: () => void;
}) {
  const client = useQueryClient();
  const [portraitId, setPortrait] = useState<string | null>();
  const portrait = portraitId === undefined ? person?.portraitId : portraitId;
  const [category, setCategory] = useState<string>();
  const categoryId =
    category ??
    person?.categoryId ??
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
      setPortrait(await uploadArtwork(file));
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
    const body = {
      portraitId,
      categoryId,
      gender,
      fullName: String(data.get("name")).trim(),
      detailedName: String(data.get("detailedName")).trim() || null,
    };
    setBusy(true);
    setError("");
    try {
      if (person)
        await unwrap(
          api.PATCH("/api/people/{id}", {
            params: { path: { id: person.id } },
            body: { ...body, expectedRevision: person.revision },
          }),
        );
      else await unwrap(api.POST("/api/people", { body }));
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
      title={person ? "编辑演员" : "新增演员"}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <form className="actor-editor glass-ui-controls" onSubmit={save}>
        <div className="actor-photo-field">
          <ActorPortrait id={portrait} name={person?.fullName ?? ""} />
          <Field
            label="演员头像"
            htmlFor="actor-photo"
            error={uploadError}
            hint="JPEG 或 PNG，最多 6 MiB"
          >
            <div className="actor-photo-actions">
              <FilePicker
                label={uploading ? "读取中…" : "选择图片"}
                accept="image/jpeg,image/png"
                disabled={busy || uploading}
                onFiles={upload}
                buttonProps={{
                  id: "actor-photo",
                  icon: <Icon name="folder" size={16} />,
                }}
              />
              {portrait && (
                <Button
                  variant="ghost"
                  disabled={busy || uploading}
                  onClick={() => {
                    setPortrait(null);
                    setUploadError("");
                  }}
                >
                  移除
                </Button>
              )}
            </div>
          </Field>
        </div>
        <Field label="常用名" htmlFor="actor-name" required>
          <Input
            id="actor-name"
            name="name"
            autoFocus
            required
            maxLength={300}
            defaultValue={person?.fullName ?? ""}
          />
        </Field>
        <Field label="详细名称" htmlFor="actor-full">
          <Input
            id="actor-full"
            name="detailedName"
            maxLength={300}
            defaultValue={person?.detailedName ?? ""}
          />
        </Field>
        <div className="actor-editor-options">
          <Field label="性别" htmlFor="actor-gender">
            <Select
              label="性别"
              id="actor-gender"
              value={gender}
              options={genders}
              onValueChange={(value) => setGender(value as Gender)}
            />
          </Field>
          <Field label="所属分类" htmlFor="actor-category" required>
            <Select
              label="所属分类"
              id="actor-category"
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

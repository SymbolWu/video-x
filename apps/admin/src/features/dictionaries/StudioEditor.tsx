import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Field,
  Input,
  Modal,
  Textarea,
} from "@video-x/glass-ui";

export function StudioEditor({
  entry,
  close,
  created,
}: {
  entry?: Schemas["ManagementStudio"];
  close: () => void;
  created: () => void;
}) {
  const client = useQueryClient();
  const [name, setName] = useState(entry?.name ?? "");
  const [detail, setDetail] = useState(entry?.detail ?? "");
  const body = {
    kind: "studio" as const,
    name: name.trim(),
    detail: detail.trim() || null,
  };
  const save = useMutation({
    mutationFn: () =>
      entry
        ? unwrap(
            api.PATCH("/api/dictionary/{id}", {
              params: { path: { id: entry.id } },
              body: { ...body, expectedRevision: entry.revision },
            }),
          )
        : unwrap(api.POST("/api/dictionary", { body })),
    onSuccess: async () => {
      if (!entry) created();
      await Promise.all(
        [
          ["studios"],
          ["dictionary"],
          ["relation-labels", "studios"],
          ["film-editor-choices", "studios"],
        ].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
      close();
    },
  });
  const stale =
    save.error instanceof ApiError && save.error.code === "REVISION_CONFLICT";
  const busy = save.isPending;
  const disabled =
    busy ||
    stale ||
    !body.name ||
    (body.name === entry?.name && body.detail === entry.detail);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!disabled) save.mutate();
  }
  return (
    <Modal
      open
      title={entry ? "编辑片商" : "新增片商"}
      width={460}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <form className="studio-editor glass-ui-controls" onSubmit={submit}>
        <Field required label="片商名称" htmlFor="studio-name">
          <Input
            autoFocus
            required
            id="studio-name"
            value={name}
            disabled={busy}
            maxLength={300}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="说明" htmlFor="studio-detail">
          <Textarea
            id="studio-detail"
            value={detail}
            rows={4}
            disabled={busy}
            maxLength={10000}
            onChange={(e) => setDetail(e.target.value)}
          />
        </Field>
        {save.error && (
          <Alert tone="danger" title="保存失败">
            {save.error.message}
          </Alert>
        )}
        <div className="glass-actions">
          <Button variant="ghost" disabled={busy} onClick={close}>
            取消
          </Button>
          {stale ? (
            <Button
              variant="primary"
              onClick={() => {
                void client.invalidateQueries({ queryKey: ["studios"] });
                close();
              }}
            >
              重新读取
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              loading={busy}
              disabled={disabled}
            >
              保存
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}

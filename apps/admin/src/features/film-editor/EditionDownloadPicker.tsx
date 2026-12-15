import { EditorError } from "./EditorParts";
import { Suspense } from "react";
import { Button, Icon, Spinner } from "@video-x/glass-ui";
import { DirectoryTree } from "../storage/StoragePicker";

export function EditionDownloadPicker({
  inbox,
  volumeId,
  volume,
  dir,
  onDir,
  selected,
  onFile,
  busy,
  error,
  back,
  confirm,
}: {
  inbox: string;
  volumeId: string;
  volume?: string;
  dir: string;
  onDir: (dir: string) => void;
  selected: string;
  onFile: (file: string) => void;
  busy: boolean;
  error: string;
  back: () => void;
  confirm: () => void;
}) {
  return (
    <fieldset
      className="storage-picker edition-download-picker"
      disabled={busy}
    >
      <div className="vx-device">
        <Icon name="folder" />
        <div>
          <strong>{volume}</strong>
          <small>{inbox}</small>
        </div>
      </div>
      <Suspense fallback={<Spinner label="读取下载目录…" />}>
        <DirectoryTree
          location={{ area: "inbox", volumeId, inbox }}
          title={inbox.split("/").at(-1) ?? inbox}
          dir={dir}
          onDir={onDir}
          disabled={busy}
          fileSelection={{
            files: selected ? [selected] : [],
            toggle: onFile,
            allowExisting: true,
            close: back,
          }}
        />
      </Suspense>
      <EditorError error={error} />
      <footer className="glass-actions">
        <Button variant="ghost" onClick={back}>
          返回
        </Button>
        <Button
          variant="primary"
          disabled={busy || !selected}
          onClick={confirm}
        >
          {busy ? "正在检测…" : "选用文件"}
        </Button>
      </footer>
    </fieldset>
  );
}

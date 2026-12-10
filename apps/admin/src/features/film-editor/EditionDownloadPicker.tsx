import { Suspense } from "react";
import { Button, ErrorNotice } from "@video-x/ui";
import { DirectoryTree } from "../storage/StoragePicker";
import { StudioIcon } from "../../shared/StudioIcon";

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
        <StudioIcon name="folder" />
        <div>
          <strong>{volume}</strong>
          <small>{inbox}</small>
        </div>
      </div>
      <Suspense fallback={<p role="status">读取下载目录…</p>}>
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
      <ErrorNotice error={error} />
      <footer className="edition-actions">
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

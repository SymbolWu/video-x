import {
  createChildDirectory,
  type DirectoryWrite,
} from "./create-directory.js";
import { PlaybackMedia } from "../playback/media-source.js";
import {
  runMediaOperation,
  type FileVersion,
  type ReadOperation,
  type ReadRequest,
} from "./media-operations.js";

export type MediaFilesystem = {
  root(
    alias: string,
    mode: "read" | "write" | "remove-download",
    relative?: string,
  ): string;
  ffprobe?: string;
};

export const localMediaFilesystem: MediaFilesystem = { root: (path) => path };

export class MediaReader {
  constructor(
    private playback?: PlaybackMedia,
    private filesystem = localMediaFilesystem,
  ) {}

  usesHostReader(root: string) {
    return this.playback?.usesHostReader(root) ?? false;
  }

  createDirectory(input: DirectoryWrite) {
    // The primary workspace can be a read-only bind in the API container.
    if (this.playback?.hasHostReader)
      return this.playback.createDirectory(input);
    return createChildDirectory(this.filesystem, input);
  }

  read<K extends ReadOperation>(
    operation: K,
    root: string,
    relative = "",
    marker?: string,
    version?: FileVersion,
    frame?: ReadRequest["frame"],
  ) {
    const input = { root, relative, marker, version, frame };
    if (this.playback?.usesHostReader(root))
      return this.playback.readStorage(operation, input);
    return runMediaOperation(
      operation,
      this.filesystem.root(root, "read"),
      input,
      this.filesystem.ffprobe,
    );
  }
}

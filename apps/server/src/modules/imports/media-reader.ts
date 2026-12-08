import { PlaybackMedia } from "../playback/media-source.js";
import {
  runMediaOperation,
  type FileVersion,
  type ReadOperation,
} from "./media-operations.js";

export class MediaReader {
  constructor(private playback?: PlaybackMedia) {}

  usesHostReader(root: string) {
    return this.playback?.usesHostReader(root) ?? false;
  }

  read<K extends ReadOperation>(
    operation: K,
    root: string,
    relative = "",
    marker?: string,
    version?: FileVersion,
  ) {
    const input = { root, relative, marker, version };
    if (this.playback?.usesHostReader(root))
      return this.playback.readStorage(operation, input);
    return runMediaOperation(operation, root, input);
  }
}

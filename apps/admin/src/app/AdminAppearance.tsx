import { useState } from "react";
import {
  AnchoredPopover,
  AppearanceControls,
  loadAppearancePreferences,
  saveAppearancePreferences,
} from "@video-x/ui";
import { StudioIcon } from "../shared/StudioIcon";
import { viewerBase } from "./viewer-link";

export function AdminAppearance() {
  const [anchor, setAnchor] = useState<DOMRect>();
  const [preferences, setPreferences] = useState(() =>
    loadAppearancePreferences("admin"),
  );

  return (
    <>
      <button
        type="button"
        className="admin-appearance-trigger"
        aria-expanded={Boolean(anchor)}
        aria-haspopup="dialog"
        onClick={(event) =>
          setAnchor(
            anchor ? undefined : event.currentTarget.getBoundingClientRect(),
          )
        }
      >
        <StudioIcon name="filter" />
        外观
      </button>
      {anchor && (
        <AnchoredPopover
          open
          anchor={anchor}
          title="外观"
          width={278}
          className="admin-appearance-panel"
          onClose={() => setAnchor(undefined)}
        >
          <AppearanceControls
            preferences={preferences}
            onChange={(next) => {
              saveAppearancePreferences("admin", next);
              setPreferences(next);
            }}
          />
          <a className="admin-appearance-link" href={viewerBase() || "/"}>
            <StudioIcon name="play" />
            观看端
            <StudioIcon name="arrowRight" />
          </a>
        </AnchoredPopover>
      )}
    </>
  );
}

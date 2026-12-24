import { useLayoutEffect, useRef, useState } from "react";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  loadAppearancePreferences,
  saveAppearancePreferences,
  themes,
  type AppearancePreferences,
} from "@video-x/design-tokens/appearance";

type Preferences = Schemas["ViewerPreferences"];
const cacheOwner = "video-x-viewer-profile";

function initialPreferences(profile: Schemas["Profile"]): Preferences {
  const saved = profile.viewerPreferences ?? {};
  try {
    const owner = localStorage.getItem(cacheOwner);
    if (!owner || owner === profile.id) {
      const previous = loadAppearancePreferences("viewer");
      return {
        appearance: previous.appearance,
        theme: previous.theme.id,
        ...saved,
      };
    }
  } catch {
    // A browser may disable local storage. The profile is still available.
  }
  return saved;
}

export function useViewerPreferences(profile: Schemas["Profile"]) {
  const [settings, setSettings] = useState(() => initialPreferences(profile));
  const [failed, setFailed] = useState(false);
  const queued = useRef<Preferences>({});
  const saving = useRef(false);
  const appearance = settings.appearance ?? "dark";
  const theme = themes.find((item) => item.id === settings.theme) ?? themes[0];

  useLayoutEffect(() => {
    saveAppearancePreferences("viewer", { appearance, theme });
    try {
      localStorage.setItem(cacheOwner, profile.id);
    } catch {
      // Storage is optional.
    }
  }, [appearance, theme, profile.id]);

  useLayoutEffect(() => {
    const pending = queued;
    return () => {
      pending.current = {};
    };
  }, []);

  // Keep the latest choice per field while the previous request is in flight.
  async function flush() {
    if (saving.current) return;
    saving.current = true;
    setFailed(false);
    try {
      while (Object.keys(queued.current).length) {
        const body = queued.current;
        queued.current = {};
        try {
          await unwrap(api.PATCH("/api/auth/me/viewer-preferences", { body }));
        } catch {
          queued.current = { ...body, ...queued.current };
          setFailed(true);
          return;
        }
      }
    } finally {
      saving.current = false;
    }
  }

  function update(patch: Preferences) {
    setSettings((previous) => ({ ...previous, ...patch }));
    queued.current = { ...queued.current, ...patch };
    void flush();
  }

  function changeAppearance(next: AppearancePreferences) {
    const patch: Preferences = {};
    if (appearance !== next.appearance) patch.appearance = next.appearance;
    if (theme.id !== next.theme.id) patch.theme = next.theme.id;
    if (patch.appearance || patch.theme) update(patch);
  }

  return {
    settings,
    update,
    appearanceSettings: {
      value: { appearance, theme },
      onChange: changeAppearance,
    },
    failed,
    retry: flush,
  };
}

import React from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import "./app/base.css";
import { Experience } from "./app/Experience";
import {
  applyAppearancePreferences,
  loadAppearancePreferences,
} from "@video-x/design-tokens/appearance";
import { AuthGate } from "@video-x/web-auth";

applyAppearancePreferences(loadAppearancePreferences("viewer"));

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 10000 } },
});
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <AuthGate client="viewer">
        {(profile, logout) => (
          <Experience
            key={profile.id}
            profile={profile}
            logout={async () => {
              await logout();
              client.clear();
            }}
          />
        )}
      </AuthGate>
    </QueryClientProvider>
  </React.StrictMode>,
);

import React from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  applyAppearancePreferences,
  AuthGate,
  loadAppearancePreferences,
} from "@video-x/ui";
import "@video-x/design-tokens";
import "./app/style.css";
import { Admin } from "./app/Admin";
applyAppearancePreferences(loadAppearancePreferences("admin"));

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 10000 } },
});
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <AuthGate>
        {(profile, logout) => (
          <Admin
            userName={profile.displayName.trim() || profile.username}
            logout={logout}
          />
        )}
      </AuthGate>
    </QueryClientProvider>
  </React.StrictMode>,
);

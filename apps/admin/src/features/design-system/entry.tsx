import React from "react";
import { createRoot } from "react-dom/client";
import {
  applyAppearancePreferences,
  loadAppearancePreferences,
  ToastProvider,
} from "@video-x/ui";
import "@video-x/design-tokens";
import { Gallery } from "./Gallery";
import "./gallery.css";

applyAppearancePreferences(loadAppearancePreferences("gallery"));

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ToastProvider>
      <Gallery />
    </ToastProvider>
  </React.StrictMode>,
);

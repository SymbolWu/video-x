import React from "react";
import { createRoot } from "react-dom/client";
import { ToastProvider } from "@video-x/ui";
import "@video-x/design-tokens";
import { Gallery } from "./Gallery";
import "./gallery.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ToastProvider>
      <Gallery />
    </ToastProvider>
  </React.StrictMode>,
);

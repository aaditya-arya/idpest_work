import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../app/globals.css";
import Workspace from "../app/components/workspace";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Workspace />
    </StrictMode>,
  );
}

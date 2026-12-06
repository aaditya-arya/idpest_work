import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../app/globals.css";
import "../app/workspace-theme.css";
import '../app/record-workspace.css';
import '../app/workspace-controls.css';
import '../app/quotation.css';
import '../app/workspace-motion.css';
import Workspace from "../app/components/workspace";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Workspace />
    </StrictMode>,
  );
}

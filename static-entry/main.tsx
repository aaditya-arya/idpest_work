import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../app/globals.css";
import "../app/workspace-theme.css";
import '../app/record-workspace.css';
import '../app/workspace-controls.css';
import '../app/quotation.css';
import '../app/workspace-glass.css';
import '../app/sales-workspace.css';
import '../app/sales-experience.css';
import '../app/workspace-motion.css';
import '../app/workspace-refinements.css';
import '../app/company-quotation.css';
import '../app/quotation-wizard.css';
import '../app/crm-experience.css';
import '../app/workspace-polish.css';
import '../app/sales-dark.css';
import '../app/quotation-studio.css';
import '../app/report-library.css';
import '../app/workspace-date.css';
import '../app/crm-profile-polish.css';
import '../app/sales-lead-profile.css';
import Workspace from "../app/components/workspace";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Workspace />
    </StrictMode>,
  );
}

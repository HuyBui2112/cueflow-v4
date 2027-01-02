import { projects } from "./application/projects";
import { createRoot } from "react-dom/client";
import { loadApplicationLabel } from "./application/bootstrap";
import { App } from "./ui/App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <App loadLabel={loadApplicationLabel} projects={projects} />,
);

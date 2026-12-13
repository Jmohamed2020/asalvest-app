import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./demo.css";
import { SandboxApp } from "@/ui/sandbox-app";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SandboxApp />
  </StrictMode>,
);

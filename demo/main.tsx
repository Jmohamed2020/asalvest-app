import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./demo.css";
import { DemoRouter } from "./router";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DemoRouter>
      <App />
    </DemoRouter>
  </StrictMode>,
);

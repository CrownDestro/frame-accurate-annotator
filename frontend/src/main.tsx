import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import SelfCheck from "./SelfCheck";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {window.location.pathname === "/selfcheck" ? <SelfCheck /> : <App />}
  </StrictMode>,
);

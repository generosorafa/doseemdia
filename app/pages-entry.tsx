import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import DoseApp from "./DoseApp";
import "./globals.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Não foi possível iniciar o Dose em Dia.");
}

createRoot(root).render(
  <StrictMode>
    <DoseApp />
  </StrictMode>,
);

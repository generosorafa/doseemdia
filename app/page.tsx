import type { Metadata } from "next";
import DoseApp from "./DoseApp";

export const metadata: Metadata = {
  title: {
    absolute: "Dose em Dia — sua rotina de medicamentos, com clareza",
  },
  description:
    "Organize os horários informados na sua prescrição, registre as doses e leve os lembretes para o seu calendário.",
};

export default function Home() {
  return <DoseApp />;
}

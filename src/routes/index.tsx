import { createFileRoute } from "@tanstack/react-router";
import { NotepadEditor } from "@/components/NotepadEditor";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "InterNote AI — Predictive notepad for interpreters" },
      { name: "description", content: "Bilingual English/Spanish predictive notepad with offline medical, legal and general vocabulary." },
      { property: "og:title", content: "InterNote AI — Predictive notepad for interpreters" },
      { property: "og:description", content: "Bilingual English/Spanish predictive notepad with offline medical, legal and general vocabulary." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NotepadEditor,
});

import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { requireAppContext } from "@/server/auth/current";
import { NoteScanner } from "./note-scanner";

export const metadata: Metadata = { title: "Handwritten notes" };

export default async function NotesPage() {
  const { store } = await requireAppContext();
  return (
    <>
      <PageHeader title="Handwritten notes" description="Take a photo of a notebook page. It is read on this phone, even with no internet." />
      <NoteScanner storeId={store.storeId} />
    </>
  );
}

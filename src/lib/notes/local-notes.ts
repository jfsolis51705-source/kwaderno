"use client";
import { openDB, type IDBPDatabase } from "idb";

/** Scanned notes kept on this device only (IndexedDB), with the cleaned-up photo. */
export interface LocalNote {
  id: string;
  storeId: string;
  text: string;
  photo: Blob;
  readMs: number;
  createdAt: string;
  updatedAt: string;
}

let dbp: Promise<IDBPDatabase> | null = null;
function db() {
  dbp ??= openDB("kwaderno-notes", 1, {
    upgrade(d) {
      d.createObjectStore("notes", { keyPath: "id" }).createIndex("store", "storeId");
    },
  });
  return dbp;
}

export async function listNotes(storeId: string): Promise<LocalNote[]> {
  const all = (await (await db()).getAllFromIndex("notes", "store", storeId)) as LocalNote[];
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveNote(note: LocalNote) {
  await (await db()).put("notes", { ...note, updatedAt: new Date().toISOString() });
}

export async function deleteNote(id: string) {
  await (await db()).delete("notes", id);
}

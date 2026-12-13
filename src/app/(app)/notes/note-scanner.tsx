"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Copy, Crop as CropIcon, Download, ImageUp, Loader2, NotebookPen, Save, Square, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/app/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { deleteNote, listNotes, saveNote, type LocalNote } from "@/lib/notes/local-notes";
import { createCropper, FULL, type Crop } from "@/lib/notes/cropper";
import { preparePhoto } from "@/lib/notes/preprocess";
import { useHandwritingReader } from "@/lib/notes/use-handwriting-reader";

const fmt = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const gb = (n: number) => `${(n / 1e9).toFixed(2)} GB`;

type Draft = { id: string; photo: Blob; photoUrl: string; text: string; reading: boolean; ms: number };

export function NoteScanner({ storeId }: { storeId: string }) {
  const reader = useHandwritingReader();
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notes, setNotes] = useState<(LocalNote & { url: string })[]>([]);

  const refresh = useCallback(
    () =>
      listNotes(storeId).then((list) =>
        setNotes((old) => {
          old.forEach((n) => URL.revokeObjectURL(n.url));
          return list.map((n) => ({ ...n, url: URL.createObjectURL(n.photo) }));
        }),
      ),
    [storeId],
  );
  useEffect(() => {
    let live = true;
    listNotes(storeId).then((list) => live && setNotes(list.map((n) => ({ ...n, url: URL.createObjectURL(n.photo) }))));
    return () => {
      live = false;
    };
  }, [storeId]);

  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);

  function onPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Choose a photo (JPG, PNG or WebP)");
    setPicked({ file, url: URL.createObjectURL(file) });
  }

  async function readPhoto(file: File, crop: Crop) {
    if (picked) URL.revokeObjectURL(picked.url);
    setPicked(null);
    try {
      const { image, preview } = await preparePhoto(file, crop);
      const d: Draft = { id: crypto.randomUUID(), photo: preview, photoUrl: URL.createObjectURL(preview), text: "", reading: true, ms: 0 };
      setDraft(d);
      const r = await reader.read(image, (t) => setDraft((cur) => (cur?.id === d.id ? { ...cur, text: t } : cur)));
      setDraft((cur) => (cur?.id === d.id ? { ...cur, text: r.text, reading: false, ms: r.ms } : cur));
    } catch (e) {
      toast.error((e as Error).message || "Could not read the page");
      setDraft((cur) => (cur ? { ...cur, reading: false } : cur));
    }
  }

  async function save() {
    if (!draft) return;
    const now = new Date().toISOString();
    await saveNote({ id: draft.id, storeId, text: draft.text, photo: draft.photo, readMs: draft.ms, createdAt: now, updatedAt: now });
    URL.revokeObjectURL(draft.photoUrl);
    setDraft(null);
    toast.success("Note saved on this phone");
    refresh();
  }

  const s = reader.state;
  const ready = s.kind === "ready";
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3">
        {s.kind === "checking" && <p className="text-muted-foreground flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Checking this phone…</p>}
        {s.kind === "unsupported" && (
          <Alert variant="warning"><AlertTitle>Offline reader not available</AlertTitle><AlertDescription>{s.reason}</AlertDescription></Alert>
        )}
        {s.kind === "idle" && (
          <Card>
            <CardContent className="space-y-3">
              <p className="font-medium">Download the offline reader once</p>
              <p className="text-muted-foreground text-sm">
                It is about 3 GB, so use Wi-Fi. After that, notes are read on this phone with no internet, and photos never leave the phone.
              </p>
              <Button size="lg" className="w-full" onClick={reader.download}><Download /> Download reader</Button>
            </CardContent>
          </Card>
        )}
        {s.kind === "downloading" && (
          <Card>
            <CardContent className="space-y-2">
              <p className="flex items-center gap-2 text-sm font-medium"><Loader2 className="size-4 animate-spin" /> {s.total ? `Getting the reader ready… ${gb(s.loaded)} of ${gb(s.total)}` : "Starting the reader…"}</p>
              <div className="bg-muted h-2 overflow-hidden rounded-full"><div className="bg-primary h-full transition-all" style={{ width: `${s.total ? Math.round((s.loaded / s.total) * 100) : 5}%` }} /></div>
              <p className="text-muted-foreground text-xs">Keep this page open. If you already downloaded it, this only loads it from the phone.</p>
            </CardContent>
          </Card>
        )}
        {s.kind === "error" && (
          <Alert variant="destructive">
            <AlertTitle>The reader could not start</AlertTitle>
            <AlertDescription>
              <p className="break-words">{s.message}</p>
              <Button size="sm" className="mt-2" onClick={reader.download}>Try again</Button>
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Button size="lg" disabled={!ready || !!draft?.reading || !!picked} onClick={() => camera.current?.click()}><Camera /> Take photo</Button>
          <Button size="lg" variant="outline" disabled={!ready || !!draft?.reading || !!picked} onClick={() => picker.current?.click()}><ImageUp /> Choose photo</Button>
        </div>
        <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => (onPhoto(e.target.files?.[0]), (e.target.value = ""))} />
        <input ref={picker} type="file" accept="image/*" className="hidden" onChange={(e) => (onPhoto(e.target.files?.[0]), (e.target.value = ""))} />
        <p className="text-muted-foreground text-xs">Tip: lay the page flat in good light and fill the frame with it.</p>

        {picked && <CropStep key={picked.url} url={picked.url} onRead={(c) => readPhoto(picked.file, c)} onCancel={() => (URL.revokeObjectURL(picked.url), setPicked(null))} />}

        {draft && (
          <Card>
            <CardContent className="space-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={draft.photoUrl} alt="Scanned page" className="max-h-64 w-full rounded-md border object-contain" />
              {draft.reading && (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-muted-foreground flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Reading the page…</p>
                  <Button size="sm" variant="outline" onClick={reader.stop}><Square /> Stop</Button>
                </div>
              )}
              <Textarea aria-label="Note text" rows={14} value={draft.text} readOnly={draft.reading} onChange={(e) => setDraft({ ...draft, text: e.target.value })} placeholder="The page text appears here." />
              {!draft.reading && (
                <>
                  <p className="text-muted-foreground text-xs">Read in {(draft.ms / 1000).toFixed(1)} s. Words shown as [?] could not be read. You can fix any word before saving.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button onClick={save} disabled={!draft.text.trim()}><Save /> Save note</Button>
                    <Button variant="outline" onClick={() => (URL.revokeObjectURL(draft.photoUrl), setDraft(null))}>Discard</Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <div className="space-y-3">
        {notes.length === 0 ? (
          <EmptyState icon={NotebookPen} title="No notes yet" description="Saved notes stay on this phone. Each one keeps the photo and the full page text." />
        ) : (
          notes.map((n) => (
            <Card key={n.id}>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-muted-foreground text-xs">{fmt.format(new Date(n.createdAt))}</p>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" aria-label="Copy text" onClick={() => navigator.clipboard.writeText(n.text).then(() => toast.success("Copied"))}><Copy /></Button>
                    <Button size="icon" variant="ghost" aria-label="Delete note" onClick={async () => (await deleteNote(n.id), refresh())}><Trash2 className="text-destructive" /></Button>
                  </div>
                </div>
                <details>
                  <summary className="cursor-pointer text-sm">Photo</summary>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={n.url} alt="Saved page" className="mt-2 max-h-64 w-full rounded-md border object-contain" />
                </details>
                <Textarea
                  aria-label="Saved note text"
                  rows={8}
                  defaultValue={n.text}
                  onBlur={(e) => e.target.value !== n.text && saveNote({ ...n, text: e.target.value }).then(() => toast.success("Note updated"))}
                />
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

/** Step between taking the photo and reading it: drag the box around just the writing. */
function CropStep({ url, onRead, onCancel }: { url: string; onRead: (c: Crop) => void; onCancel: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const cropper = useRef<ReturnType<typeof createCropper> | null>(null);
  useEffect(() => {
    if (!host.current) return;
    const c = createCropper(host.current, url);
    cropper.current = c;
    return () => c.destroy();
  }, [url]);
  return (
    <Card>
      <CardContent className="space-y-3">
        <p className="text-sm font-medium">Drag the box around the writing. Leave out screens, hands and the table.</p>
        <div ref={host} className="overflow-hidden rounded-md border" />
        <div className="grid grid-cols-2 gap-2">
          <Button size="lg" onClick={() => onRead(cropper.current?.getCrop() ?? FULL)}><CropIcon /> Read this part</Button>
          <Button size="lg" variant="outline" onClick={() => onRead(FULL)}>Use whole photo</Button>
        </div>
        <Button variant="ghost" className="w-full" onClick={onCancel}><X /> Cancel</Button>
      </CardContent>
    </Card>
  );
}

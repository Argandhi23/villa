"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircleIcon, CheckCircle2Icon, StickyNoteIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { updateBookingAdminNotesAction } from "@/features/booking/admin-actions";

interface AdminNotesCardProps {
  bookingId: string;
  initialNotes: string | null;
}

export function AdminNotesCard({
  bookingId,
  initialNotes,
}: AdminNotesCardProps) {
  const router = useRouter();
  const normalizedInitial = initialNotes ?? "";
  const [prevInitialNotes, setPrevInitialNotes] = useState(normalizedInitial);
  const [notes, setNotes] = useState(normalizedInitial);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);

  if (normalizedInitial !== prevInitialNotes) {
    setPrevInitialNotes(normalizedInitial);
    setNotes(normalizedInitial);
  }

  const hasChanges = notes.trim() !== (initialNotes ?? "").trim();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSavedFeedback(false);
    setIsSaving(true);

    const result = await updateBookingAdminNotesAction({
      bookingId,
      adminNotes: notes,
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      setIsSaving(false);
      return;
    }

    setSavedFeedback(true);
    setIsSaving(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader className="border-b border-border">
        <CardTitle className="flex items-center gap-2">
          <StickyNoteIcon
            strokeWidth={1.5}
            className="size-4 text-primary"
            aria-hidden="true"
          />
          <span>Catatan Internal &amp; Riwayat</span>
        </CardTitle>
        <CardDescription>
          Hanya terlihat oleh pengelola. Riwayat reschedule tercatat otomatis di
          sini.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {errorMessage ? (
            <Alert variant="destructive">
              <AlertCircleIcon strokeWidth={1.5} />
              <AlertTitle>Gagal Menyimpan</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {savedFeedback ? (
            <Alert>
              <CheckCircle2Icon strokeWidth={1.5} className="text-primary" />
              <AlertTitle>Catatan Tersimpan</AlertTitle>
              <AlertDescription>
                Catatan internal pengelola telah diperbarui.
              </AlertDescription>
            </Alert>
          ) : null}

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="admin-notes-textarea" className="sr-only">
                Catatan Internal Pengelola
              </FieldLabel>
              <Textarea
                id="admin-notes-textarea"
                rows={4}
                placeholder="Tambahkan catatan operasional (mis. permintaan tambahan, riwayat komunikasi, atau informasi khusus)..."
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  if (savedFeedback) setSavedFeedback(false);
                }}
                disabled={isSaving}
              />
            </Field>
          </FieldGroup>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={isSaving || !hasChanges}
            >
              {isSaving ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Catatan"
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

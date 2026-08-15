"use client";

import { useRef, useState } from "react";
import { Send } from "lucide-react";
import { uploadFilesFromEvent } from "@/lib/attachment-upload";

export function CommentForm({
  teamId,
  itemId,
  onSubmit,
}: {
  teamId: string;
  itemId: string;
  onSubmit: (text: string) => Promise<{ error?: string }>;
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // A6: same paste/drop-to-attachment behavior as the description field —
  // uploads the file (logged to history) and inserts a Markdown image/link
  // reference at the cursor, leaving plain-text paste untouched.
  async function handleFiles(files: FileList | File[]) {
    const { markdown, errors } = await uploadFilesFromEvent(teamId, itemId, files);
    if (errors.length) setError(errors[0]);
    if (!markdown) return;
    const el = textareaRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    setText((prev) => `${prev.slice(0, start)}${markdown}\n${prev.slice(end)}`);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setPending(true);
    setError(null);
    const result = await onSubmit(text.trim());
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setText("");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          if (e.clipboardData.files.length > 0) {
            e.preventDefault();
            handleFiles(e.clipboardData.files);
          }
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files.length > 0) {
            e.preventDefault();
            handleFiles(e.dataTransfer.files);
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        rows={3}
        placeholder="Add a comment… use @Name to mention a teammate"
        className="w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-slate focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
      />
      {error && (
        <p className="text-xs font-medium text-status-blocked">{error}</p>
      )}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending || !text.trim()}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Send className="h-3 w-3" />
          {pending ? "Posting…" : "Comment"}
        </button>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { Send } from "lucide-react";

export function CommentForm({
  onSubmit,
}: {
  onSubmit: (text: string) => Promise<{ error?: string }>;
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        value={text}
        onChange={(e) => setText(e.target.value)}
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

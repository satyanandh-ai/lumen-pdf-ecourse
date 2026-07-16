"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type Turn = { role: "user" | "assistant"; content: string };

export default function ChatWidget({ courseId, lessonId }: { courseId: string; lessonId: string | null }) {
  const [history, setHistory] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.chatHistory(courseId).then(setHistory);
  }, [courseId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [history]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const message = input;
    setInput("");
    setHistory((h) => [...h, { role: "user", content: message }]);
    setSending(true);
    try {
      const { reply } = await api.sendChat(courseId, message, lessonId ?? undefined);
      setHistory((h) => [...h, { role: "assistant", content: reply }]);
    } catch {
      setHistory((h) => [...h, { role: "assistant", content: "Sorry, something went wrong." }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="w-80 shrink-0 border-l border-line h-full flex flex-col">
      <div className="px-4 py-4 border-b border-line">
        <h3 className="font-display text-lg">Learning companion</h3>
        <p className="text-xs text-ink/50">Ask about this lesson, or say "summarize this chapter"</p>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {history.length === 0 && (
          <p className="text-sm text-ink/40">Ask me anything about this course to get started.</p>
        )}
        {history.map((turn, i) => (
          <div
            key={i}
            className={`text-sm rounded-lg px-3 py-2 max-w-[90%] ${
              turn.role === "user" ? "bg-accent text-paper ml-auto" : "bg-accentSoft text-ink"
            }`}
          >
            {turn.content}
          </div>
        ))}
        {sending && <div className="text-xs text-ink/40">Thinking…</div>}
      </div>

      <form onSubmit={handleSend} className="p-3 border-t border-line flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question…"
          className="flex-1 border border-line rounded-lg px-3 py-2 text-sm outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={sending}
          className="px-3 py-2 rounded-lg bg-ink text-paper text-sm hover:bg-accent disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}

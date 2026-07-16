"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { uploadPdf, api } from "@/lib/api";

type Stage = "idle" | "uploading" | "generating" | "error";

export default function UploadPage() {
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function handleFile(file: File) {
    setError(null);
    setFileName(file.name);
    setStage("uploading");
    try {
      const { document_id } = await uploadPdf(file);
      setStage("generating");
      await api.generateCourse(document_id);
      pollStatus(document_id);
    } catch (e: any) {
      setError(e.message);
      setStage("error");
    }
  }

  function pollStatus(documentId: string) {
    const interval = setInterval(async () => {
      try {
        const { status, course_id, error: genError } = await api.generationStatus(documentId);
        if (status === "course_ready" && course_id) {
          clearInterval(interval);
          router.push(`/course/${course_id}`);
        } else if (status === "failed") {
          clearInterval(interval);
          setError(genError || "Course generation failed");
          setStage("error");
        }
      } catch {
        // transient error, keep polling
      }
    }, 3000);
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-lg text-center">
        <h1 className="font-display text-3xl mb-3">Upload a PDF</h1>
        <p className="text-ink/60 mb-8">Books, papers, docs — Lumen will turn it into a structured course.</p>

        {stage === "idle" && (
          <div
            onClick={() => inputRef.current?.click()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (file) handleFile(file);
            }}
            onDragOver={(e) => e.preventDefault()}
            className="border-2 border-dashed border-line rounded-xl py-16 cursor-pointer hover:border-accent transition-colors"
          >
            <p className="text-ink/70">Drop a PDF here, or click to browse</p>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
          </div>
        )}

        {(stage === "uploading" || stage === "generating") && (
          <div className="py-16">
            <div className="animate-pulse font-display text-xl">
              {stage === "uploading" ? `Uploading ${fileName}…` : "Generating your course…"}
            </div>
            <p className="text-sm text-ink/50 mt-2">
              {stage === "generating" && "This can take a few minutes for longer documents."}
            </p>
          </div>
        )}

        {stage === "error" && (
          <div className="py-8">
            <p className="text-red-600 mb-4">{error}</p>
            <button
              onClick={() => setStage("idle")}
              className="px-5 py-2.5 rounded-full bg-ink text-paper hover:bg-accent"
            >
              Try again
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

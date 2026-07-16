"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Question = { question_id: string; type: string; question: string; options?: string[] };
type Result = {
  question_id: string;
  question: string;
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
  explanation: string;
};

export default function QuizWidget({ chapterId, onClose }: { chapterId: string; onClose: () => void }) {
  const [quizId, setQuizId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<{ score: number; correct: number; total: number; results: Result[] } | null>(
    null
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .generateQuiz(chapterId)
      .then((data) => {
        setQuizId(data.quiz_id);
        setQuestions(data.questions);
      })
      .finally(() => setLoading(false));
  }, [chapterId]);

  async function handleSubmit() {
    if (!quizId) return;
    setResults(await api.submitQuiz(quizId, answers));
  }

  return (
    <div className="fixed inset-0 bg-ink/40 flex items-center justify-center p-6 z-50">
      <div className="bg-paper rounded-xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-display text-2xl">Chapter quiz</h2>
          <button onClick={onClose} className="text-ink/50 hover:text-ink">
            ✕
          </button>
        </div>

        {loading && <p className="text-ink/60">Generating quiz…</p>}

        {!loading && !results && (
          <div className="space-y-6">
            {questions.map((q, idx) => (
              <div key={q.question_id}>
                <p className="font-medium mb-2">
                  {idx + 1}. {q.question}
                </p>
                {q.type === "mcq" && q.options && (
                  <div className="space-y-1">
                    {q.options.map((opt) => (
                      <label key={opt} className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name={q.question_id}
                          value={opt}
                          onChange={() => setAnswers((a) => ({ ...a, [q.question_id]: opt }))}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                )}
                {q.type === "true_false" && (
                  <div className="flex gap-4 text-sm">
                    {["True", "False"].map((opt) => (
                      <label key={opt} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={q.question_id}
                          value={opt}
                          onChange={() => setAnswers((a) => ({ ...a, [q.question_id]: opt }))}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                )}
                {q.type === "short_answer" && (
                  <input
                    className="w-full border border-line rounded-lg px-3 py-2 text-sm outline-none focus:border-accent"
                    onChange={(e) => setAnswers((a) => ({ ...a, [q.question_id]: e.target.value }))}
                  />
                )}
              </div>
            ))}
            <button
              onClick={handleSubmit}
              className="w-full bg-ink text-paper rounded-lg py-3 font-medium hover:bg-accent"
            >
              Submit quiz
            </button>
          </div>
        )}

        {results && (
          <div>
            <p className="font-display text-3xl mb-4">
              {results.correct}/{results.total} — {results.score}%
            </p>
            <div className="space-y-4">
              {results.results.map((r) => (
                <div key={r.question_id} className={`p-3 rounded-lg ${r.is_correct ? "bg-accentSoft" : "bg-red-50"}`}>
                  <p className="font-medium text-sm">{r.question}</p>
                  <p className="text-xs mt-1">
                    Your answer: {r.user_answer || "—"} {r.is_correct ? "✓" : `✗ (correct: ${r.correct_answer})`}
                  </p>
                  <p className="text-xs text-ink/60 mt-1">{r.explanation}</p>
                </div>
              ))}
            </div>
            <button onClick={onClose} className="w-full mt-4 border border-line rounded-lg py-2.5 hover:bg-accentSoft">
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

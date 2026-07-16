"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { api } from "@/lib/api";
import CourseSidebar from "@/components/CourseSidebar";
import ChatWidget from "@/components/ChatWidget";
import QuizWidget from "@/components/QuizWidget";
import ProgressBar from "@/components/ProgressBar";

export default function CoursePage() {
  const { id: courseId } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [course, setCourse] = useState<any>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [progress, setProgress] = useState({ percentage: 0, completed_lesson_ids: [] as string[] });
  const [quizChapterId, setQuizChapterId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return router.push("/login");

      const courseData = await api.getCourse(courseId);
      setCourse(courseData);

      const requestedLesson = searchParams.get("lesson");
      const firstLesson = courseData.chapters?.[0]?.topics?.[0]?.lessons?.[0]?.id;
      setActiveLessonId(requestedLesson || firstLesson || null);

      setProgress(await api.courseProgress(courseId));
    })();
  }, [courseId, router, searchParams]);

  async function handleSelectLesson(lessonId: string) {
    setActiveLessonId(lessonId);
  }

  async function handleToggleComplete() {
    if (!activeLessonId) return;
    const isDone = progress.completed_lesson_ids.includes(activeLessonId);
    await api.updateProgress(activeLessonId, !isDone);
    setProgress(await api.courseProgress(courseId));
  }

  if (!course) return <div className="p-10 text-ink/60">Loading course…</div>;

  const activeLesson = course.chapters
    .flatMap((c: any) => c.topics)
    .flatMap((t: any) => t.lessons)
    .find((l: any) => l.id === activeLessonId);

  const isDone = activeLessonId ? progress.completed_lesson_ids.includes(activeLessonId) : false;

  return (
    <div className="h-screen flex flex-col">
      <header className="border-b border-line px-6 py-4 flex items-center justify-between">
        <div>
          <button onClick={() => router.push("/dashboard")} className="text-sm text-ink/50 hover:text-ink">
            ← Dashboard
          </button>
          <h1 className="font-display text-xl">{course.title}</h1>
        </div>
        <div className="w-48">
          <ProgressBar percentage={progress.percentage} />
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <CourseSidebar
          chapters={course.chapters}
          activeLessonId={activeLessonId}
          completedLessonIds={progress.completed_lesson_ids}
          onSelectLesson={handleSelectLesson}
          onStartQuiz={setQuizChapterId}
        />

        <main className="flex-1 overflow-y-auto px-10 py-8">
          {activeLesson ? (
            <article className="max-w-2xl mx-auto">
              <h2 className="font-display text-3xl mb-6">{activeLesson.title}</h2>

              <div className="prose-lesson text-ink/85">
                {activeLesson.explanation?.split("\n").map((p: string, i: number) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              {activeLesson.key_takeaways?.length > 0 && (
                <div className="mt-8 bg-accentSoft rounded-lg p-5">
                  <h3 className="font-medium mb-2">Key takeaways</h3>
                  <ul className="list-disc list-inside space-y-1 text-sm">
                    {activeLesson.key_takeaways.map((k: string, i: number) => (
                      <li key={i}>{k}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeLesson.real_world_example && (
                <div className="mt-6">
                  <h3 className="font-medium mb-2">Real-world example</h3>
                  <p className="text-ink/80 text-sm">{activeLesson.real_world_example}</p>
                </div>
              )}

              {activeLesson.summary && (
                <div className="mt-6 border-t border-line pt-4">
                  <h3 className="font-medium mb-2">Summary</h3>
                  <p className="text-ink/70 text-sm">{activeLesson.summary}</p>
                </div>
              )}

              <button
                onClick={handleToggleComplete}
                className={`mt-10 px-5 py-2.5 rounded-full font-medium ${
                  isDone ? "bg-accentSoft text-accent" : "bg-ink text-paper hover:bg-accent"
                }`}
              >
                {isDone ? "✓ Completed" : "Mark as complete"}
              </button>
            </article>
          ) : (
            <p className="text-ink/50">Select a lesson to begin.</p>
          )}
        </main>

        <ChatWidget courseId={courseId} lessonId={activeLessonId} />
      </div>

      {quizChapterId && <QuizWidget chapterId={quizChapterId} onClose={() => setQuizChapterId(null)} />}
    </div>
  );
}

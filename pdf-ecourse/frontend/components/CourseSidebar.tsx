type Lesson = { id: string; title: string };
type Topic = { id: string; title: string; lessons: Lesson[] };
type Chapter = { id: string; title: string; topics: Topic[] };

export default function CourseSidebar({
  chapters,
  activeLessonId,
  completedLessonIds,
  onSelectLesson,
  onStartQuiz,
}: {
  chapters: Chapter[];
  activeLessonId: string | null;
  completedLessonIds: string[];
  onSelectLesson: (lessonId: string) => void;
  onStartQuiz: (chapterId: string) => void;
}) {
  return (
    <nav className="w-72 shrink-0 border-r border-line h-full overflow-y-auto py-6 pr-4">
      {chapters.map((chapter) => (
        <div key={chapter.id} className="mb-6">
          <div className="flex items-center justify-between px-2">
            <h3 className="font-medium text-sm uppercase tracking-wide text-ink/70">{chapter.title}</h3>
            <button
              onClick={() => onStartQuiz(chapter.id)}
              className="text-xs text-accent hover:underline shrink-0 ml-2"
            >
              Quiz
            </button>
          </div>
          {chapter.topics.map((topic) => (
            <div key={topic.id} className="mt-2">
              <p className="px-2 text-xs text-ink/40">{topic.title}</p>
              <ul>
                {topic.lessons.map((lesson) => {
                  const isActive = lesson.id === activeLessonId;
                  const isDone = completedLessonIds.includes(lesson.id);
                  return (
                    <li key={lesson.id}>
                      <button
                        onClick={() => onSelectLesson(lesson.id)}
                        className={`w-full text-left px-2 py-1.5 rounded-md text-sm flex items-center gap-2 ${
                          isActive ? "bg-accentSoft text-accent font-medium" : "hover:bg-accentSoft/50"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isDone ? "bg-accent" : "bg-line"
                          }`}
                        />
                        {lesson.title}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ))}
    </nav>
  );
}

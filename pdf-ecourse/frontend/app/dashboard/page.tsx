"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { api } from "@/lib/api";

type Course = {
  id: string;
  title: string;
  description: string;
  difficulty_level: string;
  chapters: { count: number }[];
};

export default function Dashboard() {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return router.push("/login");
      setCourses(await api.listCourses());
    })();
  }, [router]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return setSearchResults(null);
    setSearchResults(await api.search(searchQuery));
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <main className="max-w-5xl mx-auto px-6 py-10">
      <div className="flex items-center justify-between mb-10">
        <h1 className="font-display text-3xl">Your courses</h1>
        <div className="flex gap-3 items-center">
          <Link href="/upload" className="px-5 py-2.5 rounded-full bg-ink text-paper font-medium hover:bg-accent">
            + New course
          </Link>
          <button onClick={handleLogout} className="text-sm text-ink/60 hover:text-ink">
            Log out
          </button>
        </div>
      </div>

      <form onSubmit={handleSearch} className="mb-10">
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search chapters, topics, lessons…"
          className="w-full border border-line rounded-lg px-4 py-3 outline-none focus:border-accent"
        />
      </form>

      {searchResults && (
        <div className="mb-10 border border-line rounded-lg divide-y divide-line">
          {searchResults.length === 0 && <p className="p-4 text-ink/60">No results.</p>}
          {searchResults.map((r) => (
            <Link
              key={r.lesson_id}
              href={`/course/${r.course_id}?lesson=${r.lesson_id}`}
              className="block p-4 hover:bg-accentSoft"
            >
              <p className="font-medium">{r.lesson_title}</p>
              <p className="text-sm text-ink/60">{r.course_title}</p>
            </Link>
          ))}
        </div>
      )}

      {courses === null && <p className="text-ink/60">Loading…</p>}
      {courses?.length === 0 && (
        <p className="text-ink/60">No courses yet — upload a PDF to generate your first one.</p>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        {courses?.map((course) => (
          <Link
            key={course.id}
            href={`/course/${course.id}`}
            className="border border-line rounded-xl p-6 hover:border-accent transition-colors"
          >
            <h2 className="font-display text-xl mb-2">{course.title}</h2>
            <p className="text-sm text-ink/60 line-clamp-2">{course.description}</p>
            <div className="mt-4 flex gap-3 text-xs text-ink/50">
              <span className="uppercase tracking-wide">{course.difficulty_level}</span>
              <span>{course.chapters?.[0]?.count ?? 0} chapters</span>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}

import { supabase } from "./supabaseClient";

const API_URL = process.env.NEXT_PUBLIC_API_URL!;

async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return { Authorization: `Bearer ${token}` };
}

export async function apiFetch(path: string, options: RequestInit = {}) {
  const headers = await authHeaders();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed: ${res.status}`);
  }
  return res.json();
}

export async function uploadPdf(file: File) {
  const headers = await authHeaders();
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_URL}/api/documents/upload`, {
    method: "POST",
    headers,
    body: formData,
  });
  if (!res.ok) throw new Error((await res.json()).detail || "Upload failed");
  return res.json();
}

export const api = {
  generateCourse: (documentId: string) =>
    apiFetch("/api/courses/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ document_id: documentId }),
    }),
  generationStatus: (documentId: string) => apiFetch(`/api/courses/${documentId}/status`),
  listCourses: () => apiFetch("/api/courses"),
  getCourse: (courseId: string) => apiFetch(`/api/courses/${courseId}`),
  courseProgress: (courseId: string) => apiFetch(`/api/progress/course/${courseId}`),
  updateProgress: (lessonId: string, completed: boolean) =>
    apiFetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lesson_id: lessonId, completed }),
    }),
  sendChat: (courseId: string, message: string, lessonId?: string) =>
    apiFetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ course_id: courseId, message, lesson_id: lessonId }),
    }),
  chatHistory: (courseId: string) => apiFetch(`/api/chat/${courseId}/history`),
  generateQuiz: (chapterId: string) =>
    apiFetch("/api/quiz/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapter_id: chapterId }),
    }),
  submitQuiz: (quizId: string, answers: Record<string, string>) =>
    apiFetch("/api/quiz/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quiz_id: quizId, answers }),
    }),
  search: (q: string) => apiFetch(`/api/search?q=${encodeURIComponent(q)}`),
};

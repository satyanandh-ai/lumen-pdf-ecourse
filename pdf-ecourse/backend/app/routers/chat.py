from fastapi import APIRouter, Depends, HTTPException
from app.database import supabase, get_current_user
from app.models.schemas import ChatMessage
from app.services import llm_service

router = APIRouter(prefix="/api/chat", tags=["chat"])


def _build_course_context(course_id: str, lesson_id: str | None) -> str:
    course = supabase.table("courses").select("title, description").eq("id", course_id).single().execute().data
    context = f"Course: {course['title']}\n{course['description']}\n"

    if lesson_id:
        lesson = supabase.table("lessons").select("*").eq("id", lesson_id).single().execute().data
        context += f"\nCurrent lesson: {lesson['title']}\n{lesson['explanation']}\nSummary: {lesson['summary']}"
    else:
        chapters = supabase.table("chapters").select("title").eq("course_id", course_id).execute().data
        context += "\nChapters: " + ", ".join(c["title"] for c in chapters)

    return context


@router.post("")
def send_message(msg: ChatMessage, user: dict = Depends(get_current_user)):
    course = supabase.table("courses").select("id, user_id").eq("id", msg.course_id).single().execute().data
    if not course or course["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Course not found")

    history_rows = (
        supabase.table("chat_history")
        .select("role, content")
        .eq("user_id", user["id"])
        .eq("course_id", msg.course_id)
        .order("created_at")
        .limit(20)
        .execute()
        .data
    )

    context = _build_course_context(msg.course_id, msg.lesson_id)
    reply = llm_service.chat_completion(context, history_rows, msg.message)

    supabase.table("chat_history").insert(
        {"user_id": user["id"], "course_id": msg.course_id, "role": "user", "content": msg.message}
    ).execute()
    supabase.table("chat_history").insert(
        {"user_id": user["id"], "course_id": msg.course_id, "role": "assistant", "content": reply}
    ).execute()

    return {"reply": reply}


@router.get("/{course_id}/history")
def get_history(course_id: str, user: dict = Depends(get_current_user)):
    rows = (
        supabase.table("chat_history")
        .select("role, content, created_at")
        .eq("user_id", user["id"])
        .eq("course_id", course_id)
        .order("created_at")
        .execute()
        .data
    )
    return rows

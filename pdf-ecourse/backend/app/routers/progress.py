from fastapi import APIRouter, Depends, HTTPException
from app.database import supabase, get_current_user
from app.models.schemas import ProgressUpdate

router = APIRouter(prefix="/api/progress", tags=["progress"])


@router.post("")
def update_progress(update: ProgressUpdate, user: dict = Depends(get_current_user)):
    supabase.table("lesson_progress").upsert(
        {
            "user_id": user["id"],
            "lesson_id": update.lesson_id,
            "completed": update.completed,
        },
        on_conflict="user_id,lesson_id",
    ).execute()
    return {"ok": True}


@router.get("/course/{course_id}")
def get_course_progress(course_id: str, user: dict = Depends(get_current_user)):
    course = supabase.table("courses").select("id").eq("id", course_id).single().execute().data
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    all_lessons = (
        supabase.table("lessons")
        .select("id, topics!inner(chapters!inner(course_id))")
        .eq("topics.chapters.course_id", course_id)
        .execute()
        .data
    )
    lesson_ids = [l["id"] for l in all_lessons]
    if not lesson_ids:
        return {"completed": 0, "total": 0, "percentage": 0, "completed_lesson_ids": []}

    progress_rows = (
        supabase.table("lesson_progress")
        .select("lesson_id, completed")
        .eq("user_id", user["id"])
        .in_("lesson_id", lesson_ids)
        .execute()
        .data
    )
    completed_ids = [p["lesson_id"] for p in progress_rows if p["completed"]]

    return {
        "completed": len(completed_ids),
        "total": len(lesson_ids),
        "percentage": round(len(completed_ids) / len(lesson_ids) * 100, 1),
        "completed_lesson_ids": completed_ids,
    }

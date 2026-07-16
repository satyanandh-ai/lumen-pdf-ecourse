from fastapi import APIRouter, Depends, Query
from app.database import supabase, get_current_user

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("")
def search(q: str = Query(min_length=1), user: dict = Depends(get_current_user)):
    # Simple ILIKE search across lesson titles/content, scoped to the user's own courses.
    # Swap for Postgres full-text search (tsvector) or a vector index if you add RAG later.
    lessons = (
        supabase.table("lessons")
        .select("id, title, explanation, topics!inner(chapters!inner(course_id, courses!inner(user_id, title)))")
        .ilike("title", f"%{q}%")
        .execute()
        .data
    )

    results = [
        {
            "lesson_id": l["id"],
            "lesson_title": l["title"],
            "course_title": l["topics"]["chapters"]["courses"]["title"],
            "course_id": l["topics"]["chapters"]["course_id"],
        }
        for l in lessons
        if l["topics"]["chapters"]["courses"]["user_id"] == user["id"]
    ]
    return results

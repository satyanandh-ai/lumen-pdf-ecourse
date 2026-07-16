from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from app.database import supabase, get_current_user
from app.models.schemas import CourseGenerateRequest
from app.services.pdf_service import chunk_text
from app.services import llm_service

router = APIRouter(prefix="/api/courses", tags=["courses"])

# Below this many characters, generate the whole course in one LLM call.
# Above it, outline first per-chunk, merge, then expand lessons — so a 300-page
# book doesn't blow the context window or produce a shallow, truncated course.
SINGLE_SHOT_CHAR_LIMIT = 15000


def _build_course_from_outline(document_id: str, user_id: str, outline: dict, source_text: str):
    course_row = (
        supabase.table("courses")
        .insert(
            {
                "user_id": user_id,
                "document_id": document_id,
                "title": outline["title"],
                "description": outline["description"],
                "estimated_learning_time_minutes": outline.get("estimated_learning_time_minutes"),
                "difficulty_level": outline.get("difficulty_level"),
                "learning_objectives": outline.get("learning_objectives", []),
                "prerequisites": outline.get("prerequisites", []),
                "status": "ready",
            }
        )
        .execute()
        .data[0]
    )

    for chapter_idx, chapter in enumerate(outline["chapters"]):
        chapter_row = (
            supabase.table("chapters")
            .insert({"course_id": course_row["id"], "title": chapter["title"], "order_index": chapter_idx})
            .execute()
            .data[0]
        )

        for topic_idx, topic in enumerate(chapter["topics"]):
            topic_row = (
                supabase.table("topics")
                .insert({"chapter_id": chapter_row["id"], "title": topic["title"], "order_index": topic_idx})
                .execute()
                .data[0]
            )

            for lesson_idx, lesson in enumerate(topic["lessons"]):
                supabase.table("lessons").insert(
                    {
                        "topic_id": topic_row["id"],
                        "title": lesson["title"],
                        "explanation": lesson["explanation"],
                        "key_takeaways": lesson.get("key_takeaways", []),
                        "important_notes": lesson.get("important_notes", []),
                        "real_world_example": lesson.get("real_world_example", ""),
                        "summary": lesson.get("summary", ""),
                        "order_index": lesson_idx,
                    }
                ).execute()

    return course_row["id"]


def _generate_course_task(document_id: str, user_id: str):
    doc = supabase.table("documents").select("*").eq("id", document_id).single().execute().data
    pages = doc["pages"]
    full_text = "\n\n".join(p["text"] for p in pages)

    try:
        if doc["char_count"] <= SINGLE_SHOT_CHAR_LIMIT:
            outline = llm_service.generate_course_outline(full_text)
        else:
            # Large document: outline each chunk, then expand each lesson using the
            # chunk it came from as grounding context, keeping every LLM call small.
            chunks = chunk_text(pages)
            merged_chapters = []
            for chunk in chunks:
                partial = llm_service.generate_partial_outline(chunk)
                for ch in partial.get("chapters", []):
                    merged_chapters.append((ch, chunk))

            outline_chapters = []
            for ch, source_chunk in merged_chapters:
                topics_out = []
                for topic in ch["topics"]:
                    lessons_out = []
                    for lesson_title in topic["lesson_titles"]:
                        content = llm_service.generate_lesson_content(lesson_title, source_chunk)
                        lessons_out.append({"title": lesson_title, **content})
                    topics_out.append({"title": topic["title"], "lessons": lessons_out})
                outline_chapters.append({"title": ch["title"], "topics": topics_out})

            outline = {
                "title": doc["filename"].rsplit(".", 1)[0],
                "description": "AI-generated course from an uploaded document.",
                "estimated_learning_time_minutes": len(outline_chapters) * 20,
                "difficulty_level": "intermediate",
                "learning_objectives": [],
                "prerequisites": [],
                "chapters": outline_chapters,
            }

        _build_course_from_outline(document_id, user_id, outline, full_text)
        supabase.table("documents").update({"status": "course_ready"}).eq("id", document_id).execute()
    except Exception as e:
        supabase.table("documents").update({"status": "failed", "error": str(e)}).eq("id", document_id).execute()


@router.post("/generate")
def generate_course(
    req: CourseGenerateRequest, background_tasks: BackgroundTasks, user: dict = Depends(get_current_user)
):
    doc = supabase.table("documents").select("*").eq("id", req.document_id).single().execute().data
    if not doc or doc["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Document not found")

    supabase.table("documents").update({"status": "generating"}).eq("id", req.document_id).execute()
    background_tasks.add_task(_generate_course_task, req.document_id, user["id"])

    return {"status": "generating", "document_id": req.document_id}


@router.get("/{document_id}/status")
def get_generation_status(document_id: str, user: dict = Depends(get_current_user)):
    doc = supabase.table("documents").select("status, error").eq("id", document_id).single().execute().data
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    course = supabase.table("courses").select("id").eq("document_id", document_id).execute().data
    return {"status": doc["status"], "error": doc.get("error"), "course_id": course[0]["id"] if course else None}


@router.get("")
def list_courses(user: dict = Depends(get_current_user)):
    courses = (
        supabase.table("courses")
        .select("*, chapters(count)")
        .eq("user_id", user["id"])
        .order("created_at", desc=True)
        .execute()
        .data
    )
    return courses


@router.get("/{course_id}")
def get_course(course_id: str, user: dict = Depends(get_current_user)):
    course = supabase.table("courses").select("*").eq("id", course_id).single().execute().data
    if not course or course["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Course not found")

    chapters = (
        supabase.table("chapters")
        .select("*, topics(*, lessons(*))")
        .eq("course_id", course_id)
        .order("order_index")
        .execute()
        .data
    )
    course["chapters"] = chapters
    return course

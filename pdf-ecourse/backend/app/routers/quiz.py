from fastapi import APIRouter, Depends, HTTPException
from app.database import supabase, get_current_user
from app.models.schemas import QuizGenerateRequest, QuizSubmission
from app.services import llm_service

router = APIRouter(prefix="/api/quiz", tags=["quiz"])


@router.post("/generate")
def generate_quiz(req: QuizGenerateRequest, user: dict = Depends(get_current_user)):
    chapter = (
        supabase.table("chapters")
        .select("*, topics(*, lessons(*))")
        .eq("id", req.chapter_id)
        .single()
        .execute()
        .data
    )
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter not found")

    content_parts = []
    for topic in chapter["topics"]:
        for lesson in topic["lessons"]:
            content_parts.append(f"{lesson['title']}: {lesson['explanation']}")
    chapter_content = "\n\n".join(content_parts)

    quiz_data = llm_service.generate_quiz(chapter_content, req.question_count, req.question_types)

    quiz_row = (
        supabase.table("quizzes")
        .insert({"chapter_id": req.chapter_id, "user_id": user["id"], "questions": quiz_data["questions"]})
        .execute()
        .data[0]
    )

    # Strip correct answers before returning to the client
    questions_for_client = [
        {k: v for k, v in q.items() if k not in ("correct_answer", "explanation")}
        for q in quiz_data["questions"]
    ]
    for q, qc in zip(quiz_data["questions"], questions_for_client):
        qc["question_id"] = str(quiz_data["questions"].index(q))

    return {"quiz_id": quiz_row["id"], "questions": questions_for_client}


@router.post("/submit")
def submit_quiz(submission: QuizSubmission, user: dict = Depends(get_current_user)):
    quiz = supabase.table("quizzes").select("*").eq("id", submission.quiz_id).single().execute().data
    if not quiz or quiz["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Quiz not found")

    questions = quiz["questions"]
    results = []
    correct_count = 0

    for idx, q in enumerate(questions):
        qid = str(idx)
        user_answer = submission.answers.get(qid, "")
        is_correct = user_answer.strip().lower() == str(q["correct_answer"]).strip().lower()
        if is_correct:
            correct_count += 1
        results.append(
            {
                "question_id": qid,
                "question": q["question"],
                "user_answer": user_answer,
                "correct_answer": q["correct_answer"],
                "is_correct": is_correct,
                "explanation": q["explanation"],
            }
        )

    score_pct = round(correct_count / len(questions) * 100, 1) if questions else 0

    supabase.table("quiz_attempts").insert(
        {
            "quiz_id": submission.quiz_id,
            "user_id": user["id"],
            "answers": submission.answers,
            "score": score_pct,
        }
    ).execute()

    return {"score": score_pct, "correct": correct_count, "total": len(questions), "results": results}

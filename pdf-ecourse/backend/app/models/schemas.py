from pydantic import BaseModel
from typing import Optional


class CourseGenerateRequest(BaseModel):
    document_id: str


class ProgressUpdate(BaseModel):
    lesson_id: str
    completed: bool


class ChatMessage(BaseModel):
    course_id: str
    message: str
    lesson_id: Optional[str] = None


class QuizGenerateRequest(BaseModel):
    chapter_id: str
    question_count: int = 5
    question_types: list[str] = ["mcq", "true_false", "short_answer"]


class QuizSubmission(BaseModel):
    quiz_id: str
    answers: dict[str, str]  # question_id -> user answer

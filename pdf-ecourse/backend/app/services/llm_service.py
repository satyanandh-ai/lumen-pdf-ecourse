import json
from groq import Groq
from app.config import settings

client = Groq(api_key=settings.groq_api_key)


def _call_llm(system_prompt: str, user_prompt: str, json_mode: bool = True, temperature: float = 0.4) -> str:
    response = client.chat.completions.create(
        model=settings.groq_model,
        temperature=temperature,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        response_format={"type": "json_object"} if json_mode else None,
    )
    return response.choices[0].message.content


# ---------------------------------------------------------------------------
# Course generation
# ---------------------------------------------------------------------------

COURSE_STRUCTURE_SYSTEM_PROMPT = """You are an expert instructional designer. You convert raw \
document text into a structured, engaging online course. Always respond with ONLY valid JSON, \
no markdown fences, no commentary, matching exactly this schema:

{
  "title": string,
  "description": string,
  "estimated_learning_time_minutes": number,
  "difficulty_level": "beginner" | "intermediate" | "advanced",
  "learning_objectives": [string],
  "prerequisites": [string],
  "chapters": [
    {
      "title": string,
      "topics": [
        {
          "title": string,
          "lessons": [
            {
              "title": string,
              "explanation": string,
              "key_takeaways": [string],
              "important_notes": [string],
              "real_world_example": string,
              "summary": string
            }
          ]
        }
      ]
    }
  ]
}
"""

CHUNK_OUTLINE_SYSTEM_PROMPT = """You are an expert instructional designer analyzing one part of a \
longer document. Propose a partial course outline (chapters/topics/lesson titles only, no content \
yet) for just this chunk of text. Respond with ONLY valid JSON:
{"chapters": [{"title": string, "topics": [{"title": string, "lesson_titles": [string]}]}]}
"""

LESSON_CONTENT_SYSTEM_PROMPT = """You are an expert instructional designer writing one lesson for an \
online course, based on the provided source text. Respond with ONLY valid JSON:
{
  "explanation": string (thorough, well-structured, use the source material),
  "key_takeaways": [string],
  "important_notes": [string],
  "real_world_example": string,
  "summary": string
}
"""


def generate_course_outline(source_text: str) -> dict:
    """Single-shot generation for smaller documents that fit in one context window."""
    raw = _call_llm(
        COURSE_STRUCTURE_SYSTEM_PROMPT,
        f"Generate a complete structured course from this document:\n\n{source_text}",
    )
    return json.loads(raw)


def generate_partial_outline(chunk_text: str) -> dict:
    """Used for large PDFs: get a rough outline per chunk, to be merged and then
    expanded lesson-by-lesson so no single LLM call has to hold the whole book."""
    raw = _call_llm(
        CHUNK_OUTLINE_SYSTEM_PROMPT,
        f"Text chunk:\n\n{chunk_text}",
    )
    return json.loads(raw)


def generate_lesson_content(lesson_title: str, source_context: str) -> dict:
    raw = _call_llm(
        LESSON_CONTENT_SYSTEM_PROMPT,
        f"Lesson title: {lesson_title}\n\nRelevant source text:\n\n{source_context}",
    )
    return json.loads(raw)


# ---------------------------------------------------------------------------
# Chatbot
# ---------------------------------------------------------------------------

CHAT_SYSTEM_PROMPT = """You are an AI learning companion embedded in a course platform. Answer \
questions using the provided course/lesson context. Explain concepts clearly, offer to summarize \
chapters, suggest follow-up questions, and offer next-lesson suggestions when relevant. If asked to \
make a quiz, tell the user to use the "Generate Quiz" button instead. Keep answers focused and \
conversational, not overly long."""


def chat_completion(course_context: str, chat_history: list[dict], user_message: str) -> str:
    messages = [{"role": "system", "content": f"{CHAT_SYSTEM_PROMPT}\n\nCourse context:\n{course_context}"}]
    for turn in chat_history[-10:]:
        messages.append({"role": turn["role"], "content": turn["content"]})
    messages.append({"role": "user", "content": user_message})

    response = client.chat.completions.create(
        model=settings.groq_model,
        temperature=0.6,
        messages=messages,
    )
    return response.choices[0].message.content


# ---------------------------------------------------------------------------
# Quiz generation
# ---------------------------------------------------------------------------

QUIZ_SYSTEM_PROMPT = """You are creating a quiz for one chapter of a course. Respond with ONLY \
valid JSON matching:
{
  "questions": [
    {
      "type": "mcq" | "true_false" | "short_answer",
      "question": string,
      "options": [string] (only for mcq, omit otherwise),
      "correct_answer": string,
      "explanation": string
    }
  ]
}
"""


def generate_quiz(chapter_content: str, question_count: int, question_types: list[str]) -> dict:
    raw = _call_llm(
        QUIZ_SYSTEM_PROMPT,
        f"Create {question_count} questions using only these types: {question_types}.\n\n"
        f"Chapter content:\n\n{chapter_content}",
    )
    return json.loads(raw)

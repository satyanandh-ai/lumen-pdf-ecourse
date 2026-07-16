from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import upload, courses, progress, chat, quiz, search

app = FastAPI(title="PDF to E-Course API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload.router)
app.include_router(courses.router)
app.include_router(progress.router)
app.include_router(chat.router)
app.include_router(quiz.router)
app.include_router(search.router)


@app.get("/health")
def health():
    return {"status": "ok"}

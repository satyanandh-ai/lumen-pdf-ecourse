import pymupdf  # PyMuPDF (import name changed from fitz in recent releases)
from app.config import settings


def extract_text_from_pdf(file_bytes: bytes) -> dict:
    """Extract text page-by-page from a PDF. Returns full text plus per-page breakdown
    so large PDFs can be processed in chunks instead of one giant LLM call."""
    doc = pymupdf.open(stream=file_bytes, filetype="pdf")

    if doc.page_count > settings.max_pdf_pages:
        doc.close()
        raise ValueError(f"PDF has {doc.page_count} pages, limit is {settings.max_pdf_pages}")

    pages = []
    for page_num in range(doc.page_count):
        page = doc.load_page(page_num)
        text = page.get_text("text").strip()
        if text:
            pages.append({"page_number": page_num + 1, "text": text})

    doc.close()

    full_text = "\n\n".join(p["text"] for p in pages)
    return {
        "full_text": full_text,
        "pages": pages,
        "page_count": len(pages),
        "char_count": len(full_text),
    }


def chunk_text(pages: list[dict], max_chars: int = 12000) -> list[str]:
    """Group extracted pages into chunks under a character budget, so each chunk
    fits comfortably in an LLM context window alongside the generation prompt."""
    chunks = []
    current = []
    current_len = 0

    for page in pages:
        page_text = page["text"]
        if current_len + len(page_text) > max_chars and current:
            chunks.append("\n\n".join(current))
            current, current_len = [], 0
        current.append(page_text)
        current_len += len(page_text)

    if current:
        chunks.append("\n\n".join(current))

    return chunks

from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from app.database import supabase, get_current_user
from app.services.pdf_service import extract_text_from_pdf

router = APIRouter(prefix="/api/documents", tags=["documents"])


@router.post("/upload")
async def upload_pdf(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    file_bytes = await file.read()

    try:
        extracted = extract_text_from_pdf(file_bytes)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if extracted["char_count"] == 0:
        raise HTTPException(
            status_code=422,
            detail="No extractable text found — this PDF may be a scanned image without OCR",
        )

    # Store the raw file in Supabase Storage
    storage_path = f"{user['id']}/{file.filename}"
    supabase.storage.from_("pdfs").upload(
        storage_path, file_bytes, {"content-type": "application/pdf", "upsert": "true"}
    )

    # Store metadata + extracted text (pages as JSON) in the documents table
    result = (
        supabase.table("documents")
        .insert(
            {
                "user_id": user["id"],
                "filename": file.filename,
                "storage_path": storage_path,
                "page_count": extracted["page_count"],
                "char_count": extracted["char_count"],
                "pages": extracted["pages"],
                "status": "extracted",
            }
        )
        .execute()
    )

    document = result.data[0]
    return {"document_id": document["id"], "page_count": document["page_count"], "filename": document["filename"]}

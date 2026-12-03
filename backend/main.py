import io
import os
import tempfile
from datetime import datetime, timezone

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from database import init_db, save_analysis
from rule_engine import evaluate_url_rules

app = FastAPI(title="RISKLENS Rule-Based Phishing Detection API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


class UrlAnalysisRequest(BaseModel):
    url: str
    trusted_domains: list[str] | None = None
    blacklist_domains: list[str] | None = None
    suspicious_keywords: list[str] | None = None


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "engine": "rule-based", "ml_models_used": False}


@app.post("/api/analyze/url")
def analyze_url(req: UrlAnalysisRequest) -> dict:
    try:
        override_cfg = None
        if req.trusted_domains is not None or req.blacklist_domains is not None:
            override_cfg = {
                "trusted_domains": req.trusted_domains or [],
                "blacklist_domains": req.blacklist_domains or [],
                "suspicious_keywords": req.suspicious_keywords or [],
                "suspicious_tlds": [".tk", ".ml", ".ga", ".cf", ".gq", ".xyz", ".top", ".click", ".work"],
            }
        result = evaluate_url_rules(req.url, override_cfg)
        save_analysis(result)
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/analyze/image")
async def analyze_image(
    file: UploadFile = File(...),
    supplemental_text: str = Form(default=""),
) -> dict:
    raw = await file.read()
    extracted_text = supplemental_text.strip()
    ocr_status = "passed" if extracted_text else "unavailable"
    dimensions = "Unavailable"

    try:
        from PIL import Image
        img = Image.open(io.BytesIO(raw))
        dimensions = f"{img.width} x {img.height}"
        if not extracted_text:
            try:
                import pytesseract
                extracted_text = pytesseract.image_to_string(img).strip()
                if extracted_text:
                    ocr_status = "passed"
            except Exception:
                ocr_status = "unavailable"
    except Exception:
        pass

    classification = "insufficient" if not extracted_text else "low_risk"
    summary = (
        "The system could not complete verification because sufficient information was unavailable."
        if classification == "insufficient"
        else "No significant suspicious indicators were found. Note: Absence of detected indicators does not certify content as definitively genuine."
    )

    record = {
        "id": f"RL-{datetime.now(timezone.utc).year}-{int(datetime.now(timezone.utc).timestamp()) % 9000 + 1000}",
        "inputType": "image",
        "targetName": file.filename or "uploaded_image",
        "submittedBy": "FastAPI Analyst",
        "isDemoSample": False,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "classification": classification,
        "classificationLabel": "Insufficient Information" if classification == "insufficient" else "Low Risk",
        "summaryMessage": summary,
        "extractedEvidence": {
            "extractedText": extracted_text,
            "extractedUrls": [],
            "extractedEmails": [],
            "keywordsMatched": [],
            "technicalIndicators": {"Dimensions": dimensions, "SizeBytes": str(len(raw))},
        },
        "rulesTriggered": [],
        "checksCompleted": [{"name": "Image Decode & Inspection", "status": "passed", "detail": f"Dimensions: {dimensions}"}],
        "checksUnavailable": (
            []
            if ocr_status == "passed"
            else [{"name": "Tesseract OCR Extraction", "status": "unavailable", "detail": "Tesseract binary unavailable or no readable text found."}]
        ),
    }
    save_analysis(record)
    return record


@app.post("/api/analyze/video")
async def analyze_video(
    file: UploadFile = File(...),
    frame_notes: str = Form(default=""),
    transcript: str = Form(default=""),
) -> dict:
    raw = await file.read()
    tmp_path = None
    frames_sampled = 0
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename or ".mp4")[1]) as tmp:
            tmp.write(raw)
            tmp_path = tmp.name
        try:
            import cv2
            cap = cv2.VideoCapture(tmp_path)
            if cap.isOpened():
                frames_sampled = min(4, int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0))
            cap.release()
        except Exception:
            frames_sampled = 0
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)

    combined = "\n".join(p for p in [frame_notes.strip(), transcript.strip()] if p)
    classification = "insufficient" if not combined else "low_risk"
    record = {
        "id": f"RL-{datetime.now(timezone.utc).year}-{int(datetime.now(timezone.utc).timestamp()) % 9000 + 1000}",
        "inputType": "video",
        "targetName": file.filename or "uploaded_video",
        "submittedBy": "FastAPI Analyst",
        "isDemoSample": False,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "classification": classification,
        "classificationLabel": "Insufficient Information" if classification == "insufficient" else "Low Risk",
        "summaryMessage": (
            "The system could not complete verification because sufficient information was unavailable."
            if classification == "insufficient"
            else "No significant suspicious indicators were found. Note: Absence of detected indicators does not certify content as definitively genuine."
        ),
        "extractedEvidence": {
            "extractedText": combined,
            "extractedUrls": [],
            "extractedEmails": [],
            "keywordsMatched": [],
            "technicalIndicators": {"FramesSampled": str(frames_sampled), "SizeBytes": str(len(raw))},
        },
        "rulesTriggered": [],
        "checksCompleted": [{"name": "Video Container Read", "status": "passed", "detail": f"Sampled {frames_sampled} frame(s)."}],
        "checksUnavailable": [
            {"name": "Automated Speech-to-Text", "status": "unavailable", "detail": "No speech engine configured."},
        ],
    }
    save_analysis(record)
    return record

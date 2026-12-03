import os
import time
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from ..config import get_settings
from ..database import get_runtime_config, save_analysis_report, utc_now_iso
from ..rate_limit import rate_limit_dependency
from ..schemas import AnalysisReport, ExtractedArtifacts, UrlSubmissionRequest
from ..services.image_analyzer import analyze_image_bytes
from ..services.rule_engine import evaluate_rules, get_active_rule_version
from ..services.url_analyzer import analyze_url
from ..services.video_analyzer import analyze_video_bytes

router = APIRouter(prefix="/api/analyze", tags=["Analysis"])


def _safe_extension(filename: str) -> str:
    base = os.path.basename(filename or "")
    if "." not in base:
        return ""
    return base.rsplit(".", 1)[-1].lower()


@router.post("/url", response_model=AnalysisReport, dependencies=[Depends(rate_limit_dependency)])
async def submit_url_analysis(payload: UrlSubmissionRequest):
    started = time.perf_counter()
    cfg = get_runtime_config()
    settings = get_settings()

    api_key = cfg.get("google_safe_browsing_api_key") or settings.google_safe_browsing_api_key
    enable_gsb = bool(cfg.get("enable_google_safe_browsing", True))

    try:
        res = await analyze_url(
            payload.url,
            safe_browsing_key=api_key,
            enable_safe_browsing=enable_gsb,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    assessment, score, severity, triggered, failed_checks, summary = evaluate_rules(
        modality="url",
        rule_context=res["rule_context"],
        evidence=res["evidence"],
        checks=res["checks"],
        suspicious_threshold=int(cfg.get("suspicious_score_threshold", 30)),
    )

    duration_ms = max(1, int((time.perf_counter() - started) * 1000))
    report = AnalysisReport(
        id=f"RL-{uuid.uuid4().hex[:8].upper()}",
        timestamp=utc_now_iso(),
        input_type="url",
        input_target=res["normalized_url"],
        overall_assessment=assessment,
        risk_score=score,
        severity_level=severity,
        processing_duration_ms=duration_ms,
        rule_version=get_active_rule_version(),
        plain_language_summary=summary,
        triggered_rules=triggered,
        evidence=res["evidence"],
        checks=res["checks"],
        failed_or_unavailable_checks=failed_checks,
        extracted=ExtractedArtifacts(
            normalized_url=res["normalized_url"],
            url_components=res["url_components"],
            redirects=res["redirects"],
            dns_info=res["dns_info"],
            tls_info=res["tls_info"],
            threat_intel=res["threat_intel"],
            detected_urls=[res["normalized_url"]],
        ),
    )
    save_analysis_report(report.model_dump())
    return report


@router.post("/image", response_model=AnalysisReport, dependencies=[Depends(rate_limit_dependency)])
async def submit_image_analysis(file: UploadFile = File(...)):
    started = time.perf_counter()
    cfg = get_runtime_config()

    allowed = [e.lower() for e in cfg.get("supported_image_formats", ["jpg", "jpeg", "png", "webp"])]
    ext = _safe_extension(file.filename or "")
    if ext not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f'Unsupported image format ".{ext}". Supported: {", ".join(allowed).upper()}.',
        )

    max_bytes = int(cfg.get("max_image_size_mb", 15)) * 1024 * 1024
    content = await file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds the maximum allowed size of {cfg.get('max_image_size_mb', 15)} MB.",
        )

    try:
        res = analyze_image_bytes(content, os.path.basename(file.filename or "upload.png"))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    assessment, score, severity, triggered, failed_checks, summary = evaluate_rules(
        modality="image",
        rule_context=res["rule_context"],
        evidence=res["evidence"],
        checks=res["checks"],
        suspicious_threshold=int(cfg.get("suspicious_score_threshold", 30)),
    )

    duration_ms = max(1, int((time.perf_counter() - started) * 1000))
    report = AnalysisReport(
        id=f"RL-{uuid.uuid4().hex[:8].upper()}",
        timestamp=utc_now_iso(),
        input_type="image",
        input_target=os.path.basename(file.filename or "uploaded-image"),
        overall_assessment=assessment,
        risk_score=score,
        severity_level=severity,
        processing_duration_ms=duration_ms,
        rule_version=get_active_rule_version(),
        plain_language_summary=summary,
        triggered_rules=triggered,
        evidence=res["evidence"],
        checks=res["checks"],
        failed_or_unavailable_checks=failed_checks,
        extracted=ExtractedArtifacts(
            ocr_text=res["ocr_text"],
            detected_urls=res["detected_urls"],
            qr_codes=res["qr_codes"],
            visual_findings=res["visual_findings"],
            metadata=res["metadata"],
        ),
    )
    save_analysis_report(report.model_dump())
    return report


@router.post("/video", response_model=AnalysisReport, dependencies=[Depends(rate_limit_dependency)])
async def submit_video_analysis(file: UploadFile = File(...)):
    started = time.perf_counter()
    cfg = get_runtime_config()
    settings = get_settings()

    allowed = [e.lower() for e in cfg.get("supported_video_formats", ["mp4", "mov", "avi"])]
    ext = _safe_extension(file.filename or "")
    if ext not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f'Unsupported video format ".{ext}". Supported: {", ".join(allowed).upper()}.',
        )

    max_bytes = int(cfg.get("max_video_size_mb", 50)) * 1024 * 1024
    content = await file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Video exceeds the maximum allowed size of {cfg.get('max_video_size_mb', 50)} MB.",
        )

    enable_stt = bool(cfg.get("enable_speech_to_text", settings.enable_speech_to_text))
    max_duration = int(cfg.get("max_video_duration_sec", 60))

    try:
        res = analyze_video_bytes(
            content,
            os.path.basename(file.filename or "upload.mp4"),
            max_duration_sec=max_duration,
            enable_speech_to_text=enable_stt,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    assessment, score, severity, triggered, failed_checks, summary = evaluate_rules(
        modality="video",
        rule_context=res["rule_context"],
        evidence=res["evidence"],
        checks=res["checks"],
        suspicious_threshold=int(cfg.get("suspicious_score_threshold", 30)),
    )

    duration_ms = max(1, int((time.perf_counter() - started) * 1000))
    report = AnalysisReport(
        id=f"RL-{uuid.uuid4().hex[:8].upper()}",
        timestamp=utc_now_iso(),
        input_type="video",
        input_target=os.path.basename(file.filename or "uploaded-video"),
        overall_assessment=assessment,
        risk_score=score,
        severity_level=severity,
        processing_duration_ms=duration_ms,
        rule_version=get_active_rule_version(),
        plain_language_summary=summary,
        triggered_rules=triggered,
        evidence=res["evidence"],
        checks=res["checks"],
        failed_or_unavailable_checks=failed_checks,
        extracted=ExtractedArtifacts(
            ocr_text=res["ocr_text"],
            speech_transcript=res["speech_transcript"],
            detected_urls=res["detected_urls"],
            qr_codes=res["qr_codes"],
            visual_findings=res["visual_findings"],
            frame_summaries=res["frame_summaries"],
            metadata=res["metadata"],
        ),
    )
    save_analysis_report(report.model_dump())
    return report

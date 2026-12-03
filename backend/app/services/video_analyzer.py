import os
import subprocess
import tempfile
from typing import Any, Dict, List

import cv2
import pytesseract

from ..schemas import CheckResult, EvidenceItem
from .text_indicators import extract_text_indicators


def _probe_video_duration_seconds(video_path: str) -> float:
    """Use OpenCV (and ffprobe fallback) to inspect video duration."""
    cap = cv2.VideoCapture(video_path)
    try:
        if cap.isOpened():
            fps = cap.get(cv2.CAP_PROP_FPS) or 0.0
            frame_count = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0.0
            if fps > 0 and frame_count > 0:
                return round(frame_count / fps, 2)
    finally:
        cap.release()

    try:
        res = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                video_path,
            ],
            capture_output=True,
            text=True,
            timeout=5,
        )
        if res.returncode == 0 and res.stdout.strip():
            return round(float(res.stdout.strip()), 2)
    except Exception:
        pass
    return 0.0


def analyze_video_bytes(
    content: bytes,
    filename: str,
    max_duration_sec: int = 60,
    enable_speech_to_text: bool = False,
) -> Dict[str, Any]:
    """Decode short video, extract representative frames, run OCR & QR checks, and clean up temp media."""
    evidence: List[EvidenceItem] = []
    checks: List[CheckResult] = []
    frame_summaries: List[Dict[str, Any]] = []
    qr_codes: List[Dict[str, Any]] = []
    combined_text_parts: List[str] = []

    suffix = os.path.splitext(filename)[1] or ".mp4"
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = tmp.name

        duration_sec = _probe_video_duration_seconds(tmp_path)
        if duration_sec > max_duration_sec:
            raise ValueError(
                f"Video duration ({duration_sec}s) exceeds maximum allowed duration of {max_duration_sec}s."
            )

        cap = cv2.VideoCapture(tmp_path)
        if not cap.isOpened():
            raise ValueError("Unable to decode video stream with OpenCV/FFmpeg.")

        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)

        metadata = {
            "filename": filename,
            "file_size_bytes": len(content),
            "duration_seconds": duration_sec,
            "fps": round(fps, 2),
            "resolution": f"{width}x{height}",
            "total_frames": total_frames,
        }
        checks.append(
            CheckResult(
                name="Video Preprocessing & Container Check",
                category="metadata",
                status="passed",
                source="FFmpeg / OpenCV VideoCapture",
                detail=f"Duration {duration_sec}s, {width}x{height} @ {round(fps, 1)} fps.",
            )
        )
        evidence.append(
            EvidenceItem(
                id="ev-vid-meta",
                modality="video",
                category="metadata",
                title="Video Metadata",
                value=metadata,
                source="FFmpeg / OpenCV VideoCapture",
                status="passed",
                details=f"Validated {duration_sec}s video ({len(content)} bytes).",
            )
        )

        # Sample up to 6 representative frames evenly across the video
        sample_count = min(6, max(1, total_frames)) if total_frames > 0 else 4
        step = max(1, total_frames // sample_count) if total_frames > 0 else int(fps * 2)
        qr_detector = cv2.QRCodeDetector()
        ocr_errors = 0

        for idx in range(sample_count):
            frame_pos = idx * step
            cap.set(cv2.CAP_PROP_POS_FRAMES, frame_pos)
            ok, frame = cap.read()
            if not ok or frame is None:
                continue

            timestamp_sec = round(frame_pos / fps, 1) if fps > 0 else idx * 2.0
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            frame_text = ""
            try:
                frame_text = pytesseract.image_to_string(gray).strip()
            except Exception:
                ocr_errors += 1

            if frame_text:
                combined_text_parts.append(frame_text)

            try:
                qr_val, _, _ = qr_detector.detectAndDecode(frame)
                if qr_val and not any(q["data"] == qr_val for q in qr_codes):
                    qr_codes.append(
                        {
                            "data": qr_val,
                            "timestamp_sec": timestamp_sec,
                            "suspicious": qr_val.lower().startswith("http://")
                            or ".xyz" in qr_val.lower()
                            or ".top" in qr_val.lower(),
                        }
                    )
            except Exception:
                pass

            frame_summaries.append(
                {
                    "frame_index": frame_pos,
                    "timestamp_sec": timestamp_sec,
                    "ocr_excerpt": frame_text[:200] if frame_text else "",
                }
            )

        cap.release()

        checks.append(
            CheckResult(
                name="Representative Frame Extraction",
                category="video",
                status="passed" if frame_summaries else "failed",
                source="OpenCV Keyframe Sampler",
                detail=f"Extracted and inspected {len(frame_summaries)} representative frame(s).",
            )
        )

        full_ocr_text = "\n".join(combined_text_parts).strip()
        if ocr_errors == len(frame_summaries) and frame_summaries:
            checks.append(
                CheckResult(
                    name="Frame OCR Extraction",
                    category="ocr_text",
                    status="unavailable",
                    source="Tesseract OCR (pytesseract)",
                    detail="Tesseract OCR binary is unavailable on this host.",
                )
            )
        else:
            checks.append(
                CheckResult(
                    name="Frame OCR Extraction",
                    category="ocr_text",
                    status="passed" if full_ocr_text else "unavailable",
                    source="Tesseract OCR (pytesseract)",
                    detail=f"Extracted {len(full_ocr_text)} characters across {len(frame_summaries)} frames."
                    if full_ocr_text
                    else "No readable overlay text extracted from sampled frames.",
                )
            )

        # Optional Speech-to-Text Check (never treated as proof of safety when disabled/unavailable)
        speech_transcript = None
        if enable_speech_to_text:
            checks.append(
                CheckResult(
                    name="Optional Speech-to-Text Analysis",
                    category="video",
                    status="unavailable",
                    source="Optional Speech-to-Text Module",
                    detail="Speech-to-text engine is not configured on this prototype host; audio track was not transcribed.",
                )
            )
        else:
            checks.append(
                CheckResult(
                    name="Optional Speech-to-Text Analysis",
                    category="video",
                    status="skipped",
                    source="Optional Speech-to-Text Module",
                    detail="Speech-to-text is disabled in system settings; spoken audio was not screened.",
                )
            )

        indicators = extract_text_indicators(full_ocr_text)
        for q in qr_codes:
            if q["data"].lower().startswith(("http://", "https://")) and q["data"] not in indicators["extracted_urls"]:
                indicators["extracted_urls"].append(q["data"])

        suspicious_qr_urls = [q["data"] for q in qr_codes if q.get("suspicious")]
        visual_findings = list(indicators["impersonation_clues"])
        if suspicious_qr_urls:
            visual_findings.append(f"QR code in video frame points to unverified URL: {', '.join(suspicious_qr_urls)}")

        if full_ocr_text:
            evidence.append(
                EvidenceItem(
                    id="ev-vid-ocr",
                    modality="video",
                    category="ocr_text",
                    title="Extracted Video Frame Text",
                    value=full_ocr_text[:800],
                    source="Tesseract OCR on Sampled Frames",
                    status="suspicious" if indicators["urgency_or_payment_present"] else "passed",
                    details=f"Collected text from {len(frame_summaries)} frames.",
                )
            )

        rule_context = {
            "threat_list_match": False,
            "is_ip_host": False,
            "lookalike_match": "",
            "unsafe_scheme": any(u.lower().startswith("http://") for u in indicators["extracted_urls"]),
            "suspicious_tld": False,
            "subdomain_count": 0,
            "is_shortener": False,
            "url_keywords": [],
            "urgency_phrases": indicators["urgency_phrases"],
            "payment_lures": indicators["payment_lures"],
            "suspicious_qr_urls": suspicious_qr_urls,
            "impersonation_clues": indicators["impersonation_clues"],
            "metadata_anomalies": [],
            "extracted_urls": indicators["extracted_urls"],
            "urgency_or_payment_present": indicators["urgency_or_payment_present"],
            "ocr_available": ocr_errors < len(frame_summaries) and bool(full_ocr_text),
        }

        return {
            "ocr_text": full_ocr_text,
            "speech_transcript": speech_transcript,
            "detected_urls": indicators["extracted_urls"],
            "qr_codes": qr_codes,
            "visual_findings": visual_findings,
            "frame_summaries": frame_summaries,
            "metadata": metadata,
            "evidence": evidence,
            "checks": checks,
            "rule_context": rule_context,
        }
    finally:
        # Privacy-preserving cleanup of uploaded video file
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass

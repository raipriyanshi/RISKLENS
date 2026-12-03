import os
import tempfile
from typing import Any, Dict, List

import cv2
import pytesseract
from PIL import ExifTags, Image

from ..schemas import CheckResult, EvidenceItem
from .text_indicators import extract_text_indicators


def _extract_exif_metadata(image: Image.Image, file_size_bytes: int, filename: str) -> Dict[str, Any]:
    meta: Dict[str, Any] = {
        "filename": filename,
        "format": image.format or "Unknown",
        "width": image.width,
        "height": image.height,
        "mode": image.mode,
        "file_size_bytes": file_size_bytes,
    }
    exif_summary: Dict[str, str] = {}
    try:
        raw_exif = image.getexif()
        if raw_exif:
            for tag_id, val in raw_exif.items():
                tag_name = ExifTags.TAGS.get(tag_id, str(tag_id))
                if tag_name in {"Make", "Model", "Software", "DateTime"}:
                    exif_summary[tag_name] = str(val)
    except Exception:
        pass
    meta["exif"] = exif_summary
    return meta


def analyze_image_bytes(content: bytes, filename: str) -> Dict[str, Any]:
    """Preprocess image with Pillow/OpenCV, run Tesseract OCR, decode QR codes, and extract indicators."""
    evidence: List[EvidenceItem] = []
    checks: List[CheckResult] = []
    qr_codes: List[Dict[str, Any]] = []
    ocr_text = ""
    metadata: Dict[str, Any] = {"filename": filename, "file_size_bytes": len(content)}
    metadata_anomalies: List[str] = []

    suffix = os.path.splitext(filename)[1] or ".png"
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = tmp.name

        # 1. Pillow Validation & Metadata
        with Image.open(tmp_path) as pil_img:
            pil_img.verify()
        with Image.open(tmp_path) as pil_img:
            metadata = _extract_exif_metadata(pil_img, len(content), filename)
            if not metadata.get("exif"):
                metadata_anomalies.append("No EXIF camera metadata present (common for screenshots or re-saved images).")

        checks.append(
            CheckResult(
                name="Image Validation & Metadata",
                category="metadata",
                status="passed",
                source="Pillow (PIL.Image)",
                detail=f"{metadata['format']} {metadata['width']}x{metadata['height']} px ({len(content)} bytes).",
            )
        )
        evidence.append(
            EvidenceItem(
                id="ev-img-meta",
                modality="image",
                category="metadata",
                title="Image Metadata",
                value=metadata,
                source="Pillow (PIL.Image)",
                status="passed",
                details=f"Format {metadata['format']}, dimensions {metadata['width']}x{metadata['height']}.",
            )
        )

        # 2. OpenCV Preprocessing
        cv_img = cv2.imread(tmp_path)
        if cv_img is None:
            raise ValueError("OpenCV failed to decode image data.")

        gray = cv2.cvtColor(cv_img, cv2.COLOR_BGR2GRAY)
        denoised = cv2.bilateralFilter(gray, 9, 75, 75)
        thresh = cv2.adaptiveThreshold(
            denoised, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 10
        )

        # 3. QR Code Detection
        qr_detector = cv2.QRCodeDetector()
        try:
            retval, decoded_info, _, _ = qr_detector.detectAndDecodeMulti(cv_img)
            if retval and decoded_info:
                for item in decoded_info:
                    if item:
                        qr_codes.append({"data": item, "suspicious": item.lower().startswith("http://") or ".xyz" in item.lower() or ".top" in item.lower()})
        except Exception:
            single_data, _, _ = qr_detector.detectAndDecode(cv_img)
            if single_data:
                qr_codes.append({"data": single_data, "suspicious": single_data.lower().startswith("http://")})

        checks.append(
            CheckResult(
                name="QR Code Detection",
                category="qr_codes",
                status="suspicious" if any(q["suspicious"] for q in qr_codes) else "passed",
                source="OpenCV QRCodeDetector",
                detail=f"Decoded {len(qr_codes)} QR code(s)." if qr_codes else "No QR codes detected.",
            )
        )
        if qr_codes:
            evidence.append(
                EvidenceItem(
                    id="ev-img-qr",
                    modality="image",
                    category="qr_codes",
                    title="Decoded QR Codes",
                    value=qr_codes,
                    source="OpenCV QRCodeDetector",
                    status="suspicious" if any(q["suspicious"] for q in qr_codes) else "passed",
                    details="; ".join(q["data"] for q in qr_codes),
                )
            )

        # 4. Tesseract OCR
        ocr_available = True
        try:
            ocr_text = pytesseract.image_to_string(thresh).strip()
            if not ocr_text:
                ocr_text = pytesseract.image_to_string(gray).strip()
            checks.append(
                CheckResult(
                    name="Tesseract OCR Extraction",
                    category="ocr_text",
                    status="passed" if ocr_text else "unavailable",
                    source="Tesseract OCR (pytesseract)",
                    detail=f"Extracted {len(ocr_text)} characters of visible text."
                    if ocr_text
                    else "No readable text could be extracted from the image.",
                )
            )
        except Exception as exc:
            ocr_available = False
            checks.append(
                CheckResult(
                    name="Tesseract OCR Extraction",
                    category="ocr_text",
                    status="unavailable",
                    source="Tesseract OCR (pytesseract)",
                    detail=f"Tesseract OCR unavailable on host: {exc}",
                )
            )

        indicators = extract_text_indicators(ocr_text)
        for q in qr_codes:
            if q["data"].lower().startswith(("http://", "https://")) and q["data"] not in indicators["extracted_urls"]:
                indicators["extracted_urls"].append(q["data"])

        if ocr_text:
            evidence.append(
                EvidenceItem(
                    id="ev-img-ocr",
                    modality="image",
                    category="ocr_text",
                    title="Extracted OCR Text",
                    value=ocr_text[:800],
                    source="Tesseract OCR (pytesseract)",
                    status="suspicious" if indicators["urgency_or_payment_present"] else "passed",
                    details=f"Extracted {len(ocr_text)} characters.",
                )
            )

        suspicious_qr_urls = [q["data"] for q in qr_codes if q.get("suspicious")]
        visual_findings = list(indicators["impersonation_clues"])
        if suspicious_qr_urls:
            visual_findings.append(f"Embedded QR code points to unverified URL: {', '.join(suspicious_qr_urls)}")

        if indicators["urgency_phrases"] or indicators["payment_lures"]:
            evidence.append(
                EvidenceItem(
                    id="ev-img-lures",
                    modality="image",
                    category="ocr_text",
                    title="Scam & Urgency Keywords",
                    value={
                        "urgency_phrases": indicators["urgency_phrases"],
                        "payment_lures": indicators["payment_lures"],
                    },
                    source="RiskLens Text Indicator Matcher",
                    status="suspicious",
                    details="Matched urgency or payment solicitation phrasing in extracted text.",
                )
            )

        rule_context = {
            "threat_list_match": False,
            "is_ip_host": False,
            "lookalike_match": "",
            "unsafe_scheme": any(u.lower().startswith("http://") for u in indicators["extracted_urls"]),
            "suspicious_tld": any(any(u.lower().endswith(t) or f"{t}/" in u.lower() for t in (".xyz", ".top", ".click", ".icu")) for u in indicators["extracted_urls"]),
            "subdomain_count": 0,
            "is_shortener": False,
            "url_keywords": [],
            "urgency_phrases": indicators["urgency_phrases"],
            "payment_lures": indicators["payment_lures"],
            "suspicious_qr_urls": suspicious_qr_urls,
            "impersonation_clues": indicators["impersonation_clues"],
            "metadata_anomalies": metadata_anomalies if (indicators["urgency_or_payment_present"] or suspicious_qr_urls) else [],
            "extracted_urls": indicators["extracted_urls"],
            "urgency_or_payment_present": indicators["urgency_or_payment_present"],
            "ocr_available": ocr_available and bool(ocr_text),
        }

        return {
            "ocr_text": ocr_text,
            "detected_urls": indicators["extracted_urls"],
            "qr_codes": qr_codes,
            "visual_findings": visual_findings,
            "metadata": metadata,
            "evidence": evidence,
            "checks": checks,
            "rule_context": rule_context,
        }
    finally:
        # Privacy-preserving cleanup of temporary uploaded file
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass

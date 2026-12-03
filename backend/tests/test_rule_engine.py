import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.rule_engine import evaluate_rules
from app.schemas import CheckResult, EvidenceItem


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("RISKLENS_DB_PATH", str(tmp_path / "test_risklens.db"))
    with TestClient(app) as test_client:
        yield test_client


def test_health_and_public_config(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    cfg = client.get("/api/config/public")
    assert cfg.status_code == 200
    assert "jpg" in cfg.json()["supported_image_formats"]


def test_url_analysis_suspicious_local_threat(client):
    res = client.post(
        "/api/analyze/url",
        json={"url": "http://secure-kyc-update-hdfc.xyz/login/verify"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["overall_assessment"] == "Suspicious"
    assert data["risk_score"] >= 30
    assert len(data["triggered_rules"]) >= 2


def test_insufficient_information_when_ocr_unavailable():
    checks = [
        CheckResult(
            name="Tesseract OCR Extraction",
            category="ocr_text",
            status="unavailable",
            source="Tesseract OCR",
            detail="No text extracted.",
        )
    ]
    evidence = [
        EvidenceItem(
            id="ev-1",
            modality="image",
            category="metadata",
            title="Metadata",
            source="Pillow",
            status="passed",
            details="PNG image",
        )
    ]
    assessment, score, _, triggered, failed, _ = evaluate_rules(
        modality="image",
        rule_context={"ocr_available": False},
        evidence=evidence,
        checks=checks,
    )
    assert assessment == "Insufficient Information"
    assert score == 0
    assert triggered == []
    assert len(failed) == 1


def test_user_registration_and_login(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Priyanshi Rai",
            "email": "priyanshi@example.com",
            "password": "securepassword123",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["email"] == "priyanshi@example.com"
    assert reg.json()["access_token"]

    login = client.post(
        "/api/auth/user-login",
        json={"email": "priyanshi@example.com", "password": "securepassword123"},
    )
    assert login.status_code == 200
    assert login.json()["full_name"] == "Priyanshi Rai"

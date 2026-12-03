# RiskLens — Rule-Based Phishing Detection System

Full-stack rule-based phishing and scam screening application organized into two separate folders:

- `frontend/` — React + Vite responsive cybersecurity dashboard (8 pages: Analyze, Report, History, Dashboard, Rules, Admin Settings, How It Works, Feedback)
- `backend/` — Python FastAPI API with modular URL, Image (OpenCV + Pillow + Tesseract OCR + QR), and Video (FFmpeg/OpenCV frame sampling) extractors, versioned YAML rule engine, rate limiting, JWT admin auth, and SQLite persistence.

## Quick Start

### 1. Start the Backend (`backend/`)

Prerequisites: Python 3.10+, Tesseract OCR (`tesseract` in PATH), and FFmpeg (`ffmpeg`/`ffprobe` in PATH for video duration/codec support).

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

Run backend tests:
```powershell
cd backend
pytest
```

### 2. Start the Frontend (`frontend/`)

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open `http://localhost:5173`.

## Sample Test Inputs

- **Phishing URL (Local Threat List + Lure Keywords + Unencrypted HTTP):**
  `http://secure-kyc-update-hdfc.xyz/login/verify` -> Expected: **Suspicious**
- **Raw IP Phishing URL:**
  `http://192.168.10.25/verify-otp` -> Expected: **Suspicious**
- **Trusted HTTPS URL:**
  `https://docs.python.org/3/` -> Expected: **Low Risk**
- **Screenshot / Image:** Upload any `.png` / `.jpg` / `.webp` screenshot containing urgent KYC/OTP wording or a QR code pointing to an `http://` link.
- **Short Video:** Upload an `.mp4` / `.mov` / `.avi` clip within the configured duration limit (`60s` default).

## Limitations

- RiskLens performs deterministic rule-based screening, not universal image-authenticity certification.
- It does not provide comprehensive deepfake detection or guaranteed voice-clone identification.
- It does not perform exhaustive malware analysis or verify every factual claim.
- It is a decision-support tool, not a replacement for human or expert review.

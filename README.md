# RISKLENS — Rule-Based Phishing Detection System

RISKLENS is a multimodal phishing detection web application built with **React.js**, **React Router**, **Lucide React**, and **jsPDF**, paired with a reference **FastAPI + SQLite** backend. It evaluates **Images, Videos, and URLs** using deterministic, explainable security rules rather than AI/ML black-box classifiers.

## Key Features

- **Minimal Authentication**: Login, Registration with password strength validation, Forgot/Reset Password, and protected dashboard routes.
- **Top-Navigation Cybersecurity Workspace**: Clean light/dark neutral theme with top navigation tabs (`Dashboard`, `Image Analysis`, `Video Analysis`, `URL Checker`, `Analysis History`, `Reports`, `Settings`, `User Profile`) and `Logout`.
- **Three Input Analysis Modules**:
  - **Image Analysis**: Drag-and-drop (`JPG`, `JPEG`, `PNG`, `WEBP`), magic-byte & EXIF/PNG metadata inspection, visual profile analysis, extracted text/links/emails, and demonstration sample generators.
  - **Video Analysis**: Drag-and-drop (`MP4`, `MOV`, `AVI`), duration & size validation, video preview player, canvas keyframe sampling, frame text/transcript rule checks, and explicit scope notice.
  - **URL Checker**: Syntax parsing, trusted domain allowlist vs phishing blacklist matching, IP-based URLs, punycode (`xn--`), brand impersonation lookalikes, suspicious TLDs, redirect parameters, and HTTPS/TLS checks.
- **Three-State Explainable Rule Engine**: Explicitly separates **Indicator Detected**, **Check Passed**, and **Check Unavailable**, producing **Low Risk**, **Suspicious**, or **Insufficient Information** assessments without claiming content is definitively genuine.
- **History, Reports & PDF Export**: Searchable/filterable analysis history and downloadable PDF evidence reports (`jsPDF`).
- **Rule Administration**: Authorized administrators can toggle/add rules, manage keywords, trusted/blacklisted domains, upload limits, and review the activity log.

## Demo Credentials

- **Analyst**: `analyst@risklens.sec` / `RiskLens@2026`
- **Administrator**: `admin@risklens.sec` / `Admin@2026`

## Running the Frontend

```bash
npm install
npm run dev
```

## Optional FastAPI Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

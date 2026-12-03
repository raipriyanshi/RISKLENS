from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


ModalityType = Literal["url", "image", "video"]
AssessmentType = Literal["Suspicious", "Low Risk", "Insufficient Information"]
CheckStatusType = Literal["passed", "suspicious", "failed", "unavailable", "skipped"]
SeverityType = Literal["low", "medium", "high", "critical"]


class EvidenceItem(BaseModel):
    """Normalized finding recorded in the common evidence schema."""

    id: str
    modality: ModalityType
    category: str
    title: str
    value: Any = None
    source: str
    status: CheckStatusType = "passed"
    details: str = ""


class CheckResult(BaseModel):
    """Individual extraction or verification step status."""

    name: str
    category: str
    status: CheckStatusType
    source: str
    detail: str


class TriggeredRule(BaseModel):
    """Rule triggered during evaluation, linked directly to supporting evidence."""

    rule_id: str
    name: str
    category: str
    severity: SeverityType
    weight: int
    explanation: str
    supporting_evidence: List[str] = Field(default_factory=list)


class ExtractedArtifacts(BaseModel):
    """Structured modality-specific extracted evidence."""

    normalized_url: Optional[str] = None
    url_components: Optional[Dict[str, Any]] = None
    redirects: List[str] = Field(default_factory=list)
    dns_info: Optional[Dict[str, Any]] = None
    tls_info: Optional[Dict[str, Any]] = None
    threat_intel: Optional[Dict[str, Any]] = None
    ocr_text: Optional[str] = None
    speech_transcript: Optional[str] = None
    detected_urls: List[str] = Field(default_factory=list)
    qr_codes: List[Dict[str, Any]] = Field(default_factory=list)
    visual_findings: List[str] = Field(default_factory=list)
    frame_summaries: List[Dict[str, Any]] = Field(default_factory=list)
    metadata: Dict[str, Any] = Field(default_factory=dict)


class AnalysisReport(BaseModel):
    """Complete explainable screening report returned and stored in SQLite."""

    id: str
    timestamp: str
    input_type: ModalityType
    input_target: str
    overall_assessment: AssessmentType
    risk_score: int
    severity_level: SeverityType
    processing_duration_ms: int
    rule_version: str
    plain_language_summary: str
    disclaimer: str = (
        "RiskLens provides rule-based screening support only. It does not guarantee authenticity, "
        "safety, or deepfake absence, and does not replace human or expert security review."
    )
    triggered_rules: List[TriggeredRule] = Field(default_factory=list)
    evidence: List[EvidenceItem] = Field(default_factory=list)
    checks: List[CheckResult] = Field(default_factory=list)
    failed_or_unavailable_checks: List[str] = Field(default_factory=list)
    extracted: ExtractedArtifacts = Field(default_factory=ExtractedArtifacts)


class UrlSubmissionRequest(BaseModel):
    url: str = Field(..., min_length=3, max_length=2048)


class SubmissionSummary(BaseModel):
    id: str
    timestamp: str
    input_type: ModalityType
    input_target: str
    overall_assessment: AssessmentType
    risk_score: int
    severity_level: SeverityType
    processing_duration_ms: int
    rule_version: str
    triggered_rule_count: int


class DashboardMetrics(BaseModel):
    total_submissions: int
    risk_distribution: Dict[str, int]
    average_processing_ms: float
    common_triggered_rules: List[Dict[str, Any]]
    recent_submissions: List[SubmissionSummary]


class RuleConfig(BaseModel):
    id: str
    name: str
    description: str
    category: str
    applicable_modality: str
    severity: SeverityType
    weight: int = Field(ge=0, le=100)
    enabled: bool = True
    evidence_requirements: List[str] = Field(default_factory=list)
    threshold: float = 1
    explanation: str
    condition: Dict[str, Any] = Field(default_factory=dict)


class RuleUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    severity: Optional[SeverityType] = None
    weight: Optional[int] = Field(default=None, ge=0, le=100)
    enabled: Optional[bool] = None
    threshold: Optional[float] = None
    explanation: Optional[str] = None


class RuleVersionEntry(BaseModel):
    id: int
    version: str
    changed_by: str
    change_summary: str
    created_at: str


class PublicLimitsResponse(BaseModel):
    max_image_size_mb: int
    max_video_size_mb: int
    max_video_duration_sec: int
    supported_image_formats: List[str]
    supported_video_formats: List[str]
    rule_version: str


class AdminSettingsPublic(BaseModel):
    max_image_size_mb: int
    max_video_size_mb: int
    max_video_duration_sec: int
    supported_image_formats: List[str]
    supported_video_formats: List[str]
    suspicious_score_threshold: int
    low_risk_max_score: int
    enable_google_safe_browsing: bool
    enable_speech_to_text: bool
    google_safe_browsing_configured: bool
    google_safe_browsing_masked: str


class AdminSettingsUpdate(BaseModel):
    max_image_size_mb: Optional[int] = Field(default=None, ge=1, le=100)
    max_video_size_mb: Optional[int] = Field(default=None, ge=1, le=250)
    max_video_duration_sec: Optional[int] = Field(default=None, ge=5, le=300)
    supported_image_formats: Optional[List[str]] = None
    supported_video_formats: Optional[List[str]] = None
    suspicious_score_threshold: Optional[int] = Field(default=None, ge=5, le=100)
    low_risk_max_score: Optional[int] = Field(default=None, ge=0, le=50)
    enable_google_safe_browsing: Optional[bool] = None
    enable_speech_to_text: Optional[bool] = None
    google_safe_browsing_api_key: Optional[str] = None


class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    role: str


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)


class UserLoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=1, max_length=128)


class UserAuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    full_name: str
    email: str
    role: str


class FeedbackRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    category: str = Field(default="general", max_length=50)
    message: str = Field(..., min_length=5, max_length=2000)

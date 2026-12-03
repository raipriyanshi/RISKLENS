from fastapi import APIRouter, Depends, HTTPException, status

from ..auth import create_access_token, hash_password, require_admin, verify_admin_credentials, verify_password
from ..config import get_settings
from ..database import create_user, get_runtime_config, get_user_by_email, update_runtime_config
from ..schemas import (
    AdminSettingsPublic,
    AdminSettingsUpdate,
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    RuleConfig,
    RuleUpdateRequest,
    UserAuthResponse,
    UserLoginRequest,
)
from ..services.rule_engine import update_rule_and_version

router = APIRouter(prefix="/api", tags=["Authentication & Admin"])


def _mask_secret(secret: str) -> str:
    if not secret:
        return "Not configured"
    if len(secret) <= 6:
        return "••••••"
    return f"••••••{secret[-4:]}"


def _build_admin_settings_public() -> AdminSettingsPublic:
    cfg = get_runtime_config()
    settings = get_settings()
    stored_key = cfg.get("google_safe_browsing_api_key") or settings.google_safe_browsing_api_key or ""
    return AdminSettingsPublic(
        max_image_size_mb=int(cfg.get("max_image_size_mb", 15)),
        max_video_size_mb=int(cfg.get("max_video_size_mb", 50)),
        max_video_duration_sec=int(cfg.get("max_video_duration_sec", 60)),
        supported_image_formats=cfg.get("supported_image_formats", ["jpg", "jpeg", "png", "webp"]),
        supported_video_formats=cfg.get("supported_video_formats", ["mp4", "mov", "avi"]),
        suspicious_score_threshold=int(cfg.get("suspicious_score_threshold", 30)),
        low_risk_max_score=int(cfg.get("low_risk_max_score", 15)),
        enable_google_safe_browsing=bool(cfg.get("enable_google_safe_browsing", True)),
        enable_speech_to_text=bool(cfg.get("enable_speech_to_text", False)),
        google_safe_browsing_configured=bool(stored_key),
        google_safe_browsing_masked=_mask_secret(stored_key),
    )


@router.post("/auth/login", response_model=LoginResponse)
def admin_login(payload: LoginRequest):
    if not verify_admin_credentials(payload.username, payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrator username or password.",
        )
    token = create_access_token(payload.username.strip(), role="admin")
    return LoginResponse(
        access_token=token,
        username=payload.username.strip(),
        role="admin",
    )


@router.post("/auth/register", response_model=UserAuthResponse, status_code=status.HTTP_201_CREATED)
def register_user(payload: RegisterRequest):
    if "@" not in payload.email or "." not in payload.email.split("@")[-1]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid email address.",
        )
    if get_user_by_email(payload.email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    user = create_user(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role="user",
    )
    token = create_access_token(user["email"], role=user["role"])
    return UserAuthResponse(
        access_token=token,
        full_name=user["full_name"],
        email=user["email"],
        role=user["role"],
    )


@router.post("/auth/user-login", response_model=UserAuthResponse)
def login_user(payload: UserLoginRequest):
    user = get_user_by_email(payload.email)
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email address or password.",
        )
    token = create_access_token(user["email"], role=user["role"])
    return UserAuthResponse(
        access_token=token,
        full_name=user["full_name"],
        email=user["email"],
        role=user["role"],
    )


@router.get("/auth/me")
def get_current_admin(user: dict = Depends(require_admin)):
    return user


@router.get("/admin/settings", response_model=AdminSettingsPublic)
def get_admin_settings(_: dict = Depends(require_admin)):
    return _build_admin_settings_public()


@router.put("/admin/settings", response_model=AdminSettingsPublic)
def put_admin_settings(payload: AdminSettingsUpdate, _: dict = Depends(require_admin)):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "supported_image_formats" in updates:
        updates["supported_image_formats"] = [
            f.strip().lower().lstrip(".") for f in updates["supported_image_formats"] if f.strip()
        ]
    if "supported_video_formats" in updates:
        updates["supported_video_formats"] = [
            f.strip().lower().lstrip(".") for f in updates["supported_video_formats"] if f.strip()
        ]
    update_runtime_config(updates)
    return _build_admin_settings_public()


@router.put("/admin/rules/{rule_id}", response_model=RuleConfig)
def edit_rule(
    rule_id: str,
    payload: RuleUpdateRequest,
    user: dict = Depends(require_admin),
):
    updated = update_rule_and_version(
        rule_id,
        payload.model_dump(),
        actor=user["username"],
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f'Rule "{rule_id}" not found.',
        )
    return updated

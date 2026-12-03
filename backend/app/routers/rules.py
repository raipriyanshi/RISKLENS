from typing import List

from fastapi import APIRouter

from ..database import get_runtime_config
from ..schemas import PublicLimitsResponse, RuleConfig, RuleVersionEntry
from ..services.rule_engine import get_active_rule_version, list_rule_versions, list_rules

router = APIRouter(prefix="/api", tags=["Rules & Public Config"])


@router.get("/rules", response_model=List[RuleConfig])
def get_rules():
    return list_rules()


@router.get("/rules/versions", response_model=List[RuleVersionEntry])
def get_rule_versions():
    return list_rule_versions()


@router.get("/config/public", response_model=PublicLimitsResponse)
def get_public_limits():
    cfg = get_runtime_config()
    return PublicLimitsResponse(
        max_image_size_mb=int(cfg.get("max_image_size_mb", 15)),
        max_video_size_mb=int(cfg.get("max_video_size_mb", 50)),
        max_video_duration_sec=int(cfg.get("max_video_duration_sec", 60)),
        supported_image_formats=cfg.get("supported_image_formats", ["jpg", "jpeg", "png", "webp"]),
        supported_video_formats=cfg.get("supported_video_formats", ["mp4", "mov", "avi"]),
        rule_version=get_active_rule_version(),
    )

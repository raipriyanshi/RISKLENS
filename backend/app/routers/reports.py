from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query, status

from ..database import delete_submission, get_dashboard_metrics, get_report_by_id, list_history
from ..schemas import AnalysisReport, DashboardMetrics, SubmissionSummary

router = APIRouter(prefix="/api", tags=["Reports & History"])


@router.get("/reports/{report_id}", response_model=AnalysisReport)
def fetch_report(report_id: str):
    report = get_report_by_id(report_id)
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f'Analysis report "{report_id}" was not found.',
        )
    return report


@router.get("/history", response_model=List[SubmissionSummary])
def fetch_history(
    modality: Optional[str] = Query(default=None),
    assessment: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
):
    return list_history(modality=modality, assessment=assessment, search=search)


@router.delete("/history/{report_id}")
def delete_report(report_id: str):
    deleted = delete_submission(report_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f'Analysis report "{report_id}" was not found.',
        )
    return {"deleted": True, "id": report_id}


@router.get("/dashboard", response_model=DashboardMetrics)
def fetch_dashboard():
    return get_dashboard_metrics()

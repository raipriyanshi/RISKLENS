from fastapi import APIRouter

from ..database import save_feedback
from ..schemas import FeedbackRequest

router = APIRouter(prefix="/api", tags=["Feedback"])


@router.post("/feedback")
def submit_feedback(payload: FeedbackRequest):
    feedback_id = save_feedback(
        name=payload.name.strip(),
        email=payload.email.strip(),
        category=payload.category.strip(),
        message=payload.message.strip(),
    )
    return {
        "saved": True,
        "id": feedback_id,
        "message": "Thank you for your feedback. It has been recorded for project review.",
    }

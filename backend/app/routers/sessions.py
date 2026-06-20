"""Session lifecycle endpoints: create, list (history), and detail."""

from fastapi import APIRouter, HTTPException, Query, status

from ..deps import CurrentUser, DbDep
from ..models import Session
from ..schemas import (
    DispatchRequest,
    SessionCreate,
    SessionDetail,
    SessionSummary,
)

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


def _owned_session(session_id: str, user: CurrentUser, db: DbDep) -> Session:
    session = db.get(Session, session_id)
    if session is None or session.user_id != user.user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Session not found"
        )
    return session


@router.post("", response_model=SessionDetail, status_code=status.HTTP_201_CREATED)
def create_session(payload: SessionCreate, user: CurrentUser, db: DbDep) -> Session:
    session = Session(
        user_id=user.user_id,
        status="created",
        title=payload.title or "Untitled session",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.get("", response_model=list[SessionSummary])
def list_sessions(
    user: CurrentUser,
    db: DbDep,
    limit: int = Query(50, ge=1, le=200),
    page: int = Query(1, ge=1),
    search: str | None = None,
) -> list[Session]:
    query = db.query(Session).filter(Session.user_id == user.user_id)
    if search:
        query = query.filter(Session.title.ilike(f"%{search}%"))
    return (
        query.order_by(Session.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )


@router.get("/{session_id}", response_model=SessionDetail)
def get_session(session_id: str, user: CurrentUser, db: DbDep) -> Session:
    return _owned_session(session_id, user, db)


@router.post("/{session_id}/dispatch")
async def dispatch_session(
    session_id: str, payload: DispatchRequest, user: CurrentUser, db: DbDep
) -> dict:
    """Push a completed session's summary to the user's configured integrations."""
    session = _owned_session(session_id, user, db)
    if session.status != "completed" or not session.summary:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Session has no completed summary to dispatch",
        )

    from ..pipeline.webhooks import dispatch_summary

    results = await dispatch_summary(
        summary=session.summary,
        title=session.title,
        user=user,
        targets=payload.targets,
    )
    return {"dispatched": results}

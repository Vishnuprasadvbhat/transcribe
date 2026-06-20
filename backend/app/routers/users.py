"""User profile and integration management endpoints."""

from fastapi import APIRouter, HTTPException, status

from ..deps import CurrentUser, DbDep
from ..pipeline.webhooks import dispatch_summary
from ..schemas import Integrations, UserPublic

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("/me", response_model=UserPublic)
def get_me(user: CurrentUser) -> UserPublic:
    return user


@router.put("/me/integrations", response_model=UserPublic)
def update_integrations(
    payload: Integrations, user: CurrentUser, db: DbDep
) -> UserPublic:
    # Store only the fields that were provided (exclude_none keeps existing keys).
    updated = dict(user.integrations or {})
    updated.update(payload.model_dump(exclude_none=True))
    user.integrations = updated
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/me/integrations/test")
async def test_integrations(user: CurrentUser, target: str = "slack") -> dict:
    """Send a test message to a configured integration and report the result."""
    required_field = {"slack": "slack_webhook", "email": "email_target"}.get(target)
    if required_field and not (user.integrations or {}).get(required_field):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"No {target} target configured",
        )
    results = await dispatch_summary(
        summary="✅ kscribe test message — your integration is working.",
        title="kscribe connection test",
        user=user,
        targets=[target],
    )
    return {"result": results.get(target, "unknown")}

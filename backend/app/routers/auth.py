"""Authentication endpoints: register and login."""

from fastapi import APIRouter, HTTPException, status

from ..deps import DbDep
from ..models import User
from ..schemas import Token, UserCreate, UserLogin
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: DbDep) -> Token:
    existing = db.query(User).filter(User.username == payload.username).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Username already taken"
        )

    user = User(
        username=payload.username,
        password_hash=hash_password(payload.password),
        integrations={},
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return Token(access_token=create_access_token(user.user_id))


@router.post("/login", response_model=Token)
def login(payload: UserLogin, db: DbDep) -> Token:
    user = db.query(User).filter(User.username == payload.username).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials"
        )
    return Token(access_token=create_access_token(user.user_id))

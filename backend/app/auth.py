from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .database import get_db
from .models import User
from .security import hash_password
from .auth_schemas import RegisterRequest, RegisterResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(
        func.lower(User.email) == payload.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email sudah terdaftar",
        )

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        role="customer",
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Email sudah terdaftar",
        )

    return RegisterResponse(
        id=str(user.id),
        email=user.email,
        role=user.role,
    )


from .auth_schemas import LoginRequest, TokenResponse
from .security import verify_password, create_access_token


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(
        func.lower(User.email) == payload.email
    ).first()

    if (
        not user
        or not user.password_hash
        or not verify_password(payload.password, user.password_hash)
    ):
        raise HTTPException(
            status_code=401,
            detail="Email atau password salah",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Akun tidak aktif",
        )

    token = create_access_token(str(user.id))

    return TokenResponse(access_token=token)


from fastapi import Header
from jose import JWTError
from uuid import UUID
from .security import decode_access_token
from .auth_schemas import MeResponse


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Token tidak ditemukan",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = authorization.split(" ", 1)[1]

    try:
        payload = decode_access_token(token)
        user_id = UUID(payload["sub"])
    except (JWTError, ValueError, KeyError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Token tidak valid atau kedaluwarsa",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter(User.id == user_id).first()

    if not user or not user.is_active:
        raise HTTPException(
            status_code=401,
            detail="Pengguna tidak ditemukan atau tidak aktif",
        )

    return user


@router.get("/me", response_model=MeResponse)
def get_me(user: User = Depends(get_current_user)):
    return MeResponse(
        id=str(user.id),
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        email_verified=user.email_verified,
    )


def require_roles(*allowed_roles: str):
    def role_checker(user: User = Depends(get_current_user)):
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail="Kamu tidak memiliki izin untuk mengakses fitur ini",
            )
        return user

    return role_checker


@router.get("/admin-check")
def admin_check(
    user: User = Depends(require_roles("admin", "developer")),
):
    return {
        "success": True,
        "message": "Akses admin diberikan",
        "role": user.role,
    }

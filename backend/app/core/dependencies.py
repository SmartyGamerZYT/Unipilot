from typing import Optional
from fastapi import Depends, HTTPException, Header
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, text
from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.security import verify_token_payload
from backend.app.models.user import User


async def is_admin_user(user: Optional[User], db: AsyncSession) -> bool:
    """Return True strictly for the single designated admin email signed in via Google OAuth."""
    if not user or not user.email:
        return False
    admin_email = (settings.ADMIN_EMAIL or "").strip().lower()
    if not admin_email or user.email.strip().lower() != admin_email:
        return False

    try:
        # Verify server-side in Neon Auth tables that this user actually
        # authenticated with Google OAuth (not merely email/password).
        result = await db.execute(
            text(
                """
                SELECT 1
                FROM neon_auth."user" u
                JOIN neon_auth.account a ON a."userId" = u.id
                WHERE LOWER(u.email) = :email
                  AND LOWER(a."providerId") = 'google'
                LIMIT 1
                """
            ),
            {"email": admin_email},
        )
        return result.first() is not None
    except Exception:
        # On SQLite or if neon_auth schema is unavailable, never grant admin blindly.
        return False


async def _get_or_sync_neon_user(payload: dict, db: AsyncSession) -> Optional[User]:
    sub = payload.get("sub")
    email = (payload.get("email") or "").strip().lower()
    name = (payload.get("name") or (email.split("@")[0] if email else "Student")).strip()
    avatar = payload.get("image") or payload.get("picture") or ""

    user = None
    if sub:
        stmt = select(User).where(User.id == str(sub))
        user = (await db.execute(stmt)).scalars().first()

    if not user and email:
        stmt = select(User).where(func.lower(User.email) == email)
        user = (await db.execute(stmt)).scalars().first()

    if not user and email:
        user = User(
            id=str(sub) if sub else None,
            email=email,
            name=name,
            avatar=avatar or "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150",
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
        return user

    if user:
        changed = False
        if avatar and not user.avatar:
            user.avatar = avatar
            changed = True
        if name and (not user.name or user.name == "Student"):
            user.name = name
            changed = True
        if changed:
            await db.commit()
            await db.refresh(user)
    return user


async def get_current_user(
    authorization: Optional[str] = Header(None),
    local_workspace: Optional[str] = Header(None, alias="X-UniPilot-Local"),
    db: AsyncSession = Depends(get_db)
) -> User:
    """Return the signed-in user (Neon Auth JWT or local JWT), or the local workspace user."""
    if authorization and authorization.startswith("Bearer "):
        token = authorization.removeprefix("Bearer ").strip()
        payload = await verify_token_payload(token)
        if payload:
            if payload.get("_auth_provider") == "neon_auth":
                user = await _get_or_sync_neon_user(payload, db)
                if user:
                    return user
            else:
                user_id = payload.get("sub")
                if user_id:
                    stmt = select(User).where(User.id == user_id)
                    result = await db.execute(stmt)
                    user = result.scalars().first()
                    if user:
                        return user

    if local_workspace in {"student", "admin"}:
        result = await db.execute(
            select(User).where(User.email == "local-workspace@unipilot.app")
        )
        user = result.scalars().first()
        if user is None:
            user = User(
                email="local-workspace@unipilot.app",
                name="Student",
                college="University Campus",
                course="Computer Science",
                semester="Semester 1",
            )
            db.add(user)
            await db.commit()
            await db.refresh(user)
        return user

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication is required.")

    raise HTTPException(status_code=401, detail="Your session is invalid or has expired. Please log in again.")


async def require_admin(
    authorization: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db)
) -> User:
    """Strict dependency requiring the single designated Google OAuth admin."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication is required.")

    token = authorization.removeprefix("Bearer ").strip()
    payload = await verify_token_payload(token)
    if not payload or payload.get("_auth_provider") != "neon_auth":
        raise HTTPException(status_code=403, detail="Admin access requires Google sign-in with the authorized admin account.")

    user = await _get_or_sync_neon_user(payload, db)
    if not await is_admin_user(user, db):
        raise HTTPException(status_code=403, detail="Admin access is restricted to the authorized Google admin account.")

    return user


async def get_optional_current_user(
    authorization: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db)
) -> Optional[User]:
    if not authorization or not authorization.startswith('Bearer '):
        return None
    try:
        token = authorization.removeprefix('Bearer ').strip()
        payload = await verify_token_payload(token)
        if not payload:
            return None
        if payload.get("_auth_provider") == "neon_auth":
            return await _get_or_sync_neon_user(payload, db)
        user_id = payload.get('sub')
        if not user_id:
            return None
        stmt = select(User).where(User.id == user_id)
        result = await db.execute(stmt)
        return result.scalars().first()
    except Exception:
        return None

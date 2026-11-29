import base64
import hashlib
import hmac
import json
import os
import secrets
import time

from fastapi import Depends, HTTPException, Request, Response
from sqlmodel import Session

from .db import get_session
from .models import User

SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-insecure-secret")
COOKIE = "cr_session"
SESSION_SECONDS = 8 * 3600
ROLES = {
    "referring_clinician": "Referring clinician",
    "receiving_clinician": "Receiving clinician",
    "facility_admin": "Facility administrator",
    "planner": "Regional supply planner",
}
STAFF = tuple(ROLES)


def hash_password(password: str, salt: str | None = None, iterations: int = 200_000) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), iterations).hex()
    return f"pbkdf2${iterations}${salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    _, iterations, salt, _ = stored.split("$")
    return hmac.compare_digest(hash_password(password, salt, int(iterations)), stored)


def keyed_hash(value: str) -> str:
    return hmac.new(SECRET_KEY.encode(), value.encode(), hashlib.sha256).hexdigest()


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def sign(payload: dict) -> str:
    body = _b64(json.dumps(payload, separators=(",", ":")).encode())
    return f"{body}.{_b64(hmac.new(SECRET_KEY.encode(), body.encode(), hashlib.sha256).digest())}"


def unsign(token: str) -> dict | None:
    try:
        body, sig = token.split(".")
        expected = _b64(hmac.new(SECRET_KEY.encode(), body.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        payload = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        return payload if payload.get("exp", 0) > time.time() else None
    except (ValueError, json.JSONDecodeError):
        return None


def set_session(response: Response, request: Request, user: User) -> None:
    secure = request.headers.get("x-forwarded-proto", request.url.scheme) == "https"
    token = sign({"sub": user.username, "role": user.role, "exp": int(time.time()) + SESSION_SECONDS})
    response.set_cookie(COOKIE, token, max_age=SESSION_SECONDS, httponly=True, samesite="lax", secure=secure, path="/")


def current_user(request: Request, s: Session = Depends(get_session)) -> User | None:
    payload = unsign(request.cookies.get(COOKIE, ""))
    return s.get(User, payload["sub"]) if payload else None


def require(*roles: str):
    def dep(user: User | None = Depends(current_user)) -> User:
        if not user:
            raise HTTPException(401, "Sign in required")
        if roles and user.role not in roles:
            raise HTTPException(403, f"Your role ({ROLES[user.role]}) cannot perform this action")
        return user
    return dep


def public_user(u: User) -> dict:
    return {"username": u.username, "name": u.name, "role": u.role, "role_label": ROLES[u.role], "facility_id": u.facility_id}

import hmac

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from module_10.config import API_KEY
from module_10.lib.route import access_guard

bearer = HTTPBearer(auto_error=False, description="The API_KEY value from server/.env")


@access_guard
async def require_api_key(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> None:
    token = credentials.credentials if credentials else ""
    if not API_KEY or not hmac.compare_digest(token.encode(), API_KEY.encode()):
        raise HTTPException(status_code=401, detail="Unauthorized")


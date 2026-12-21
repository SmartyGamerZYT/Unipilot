from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.database import get_db
from backend.app.core.dependencies import get_current_user
from backend.app.models.user import User
from backend.app.models.workspace_record import WorkspaceRecord

router = APIRouter(prefix="/api/workspace-data", tags=["Workspace data"])


class RecordValue(BaseModel):
    value: str = Field(max_length=2_000_000)


@router.get("")
async def list_records(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(WorkspaceRecord).where(WorkspaceRecord.user_id == user.id))
    return {"records": {row.key: row.value for row in result.scalars()}}


@router.put("/{key}")
async def put_record(key: str, payload: RecordValue, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    row = await db.get(WorkspaceRecord, (user.id, key))
    if row:
        row.value = payload.value
    else:
        db.add(WorkspaceRecord(user_id=user.id, key=key, value=payload.value))
    await db.commit()
    return {"saved": True}


@router.delete("/{key}")
async def delete_record(key: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    row = await db.get(WorkspaceRecord, (user.id, key))
    if row:
        await db.delete(row)
        await db.commit()
    return {"deleted": True}

from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from backend.app.core.database import get_db
from backend.app.core.dependencies import get_current_user
from backend.app.models.user import User
from backend.app.models.planner import StudyTask

router = APIRouter(prefix="/planner", tags=["Smart Academic Planner & Timetable"])

@router.get("/tasks")
async def get_study_tasks(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(StudyTask).where(StudyTask.user_id == current_user.id)
    tasks = (await db.execute(stmt)).scalars().all()
    return tasks

@router.post("/tasks/{task_id}/toggle")
async def toggle_task_completed(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(StudyTask).where(StudyTask.id == task_id, StudyTask.user_id == current_user.id)
    task = (await db.execute(stmt)).scalars().first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    
    task.completed = not task.completed
    await db.commit()
    await db.refresh(task)
    return {"id": task.id, "completed": task.completed}

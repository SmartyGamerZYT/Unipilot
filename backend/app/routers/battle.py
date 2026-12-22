import asyncio
import json
import random
import string
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.core.dependencies import get_current_user
from backend.app.models.battle import BattleRoom
from backend.app.models.ace_models import AceQuizSessionQuestion, AceTopic, AceTopicSummary
from backend.app.models.user import User
from backend.app.services.ai_service import generate_quiz

router = APIRouter(prefix="/battle", tags=["Peer Battle Arena"])


class CreateBattleRequest(BaseModel):
    subject: str = "Computer Science"
    topic: str = "General Review"
    difficulty: str = "Medium"
    content: Optional[str] = ""


class SubmitBattleRequest(BaseModel):
    score: int
    finished: bool = False


def _gen_code() -> str:
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


def _fallback_15_questions(subject: str, topic: str, difficulty: str) -> List[Dict]:
    base_concepts = [
        (f"In {topic}, what is the primary goal of a well-structured design?",
         ["Improve reliability and clarity", "Increase unnecessary complexity", "Ignore edge cases", "Avoid testing"], 0),
        (f"Which difficulty-level approach fits {difficulty} mastery of {topic}?",
         ["Active recall and problem solving", "Passive re-reading only", "Skipping fundamentals", "Memorizing without context"], 0),
        (f"When studying {subject}, how do you verify your understanding of {topic}?",
         ["Explain it simply and solve practice problems", "Close the textbook immediately", "Copy notes verbatim", "Avoid examples"], 0),
        (f"What is the best time-complexity target when optimizing algorithms in {subject}?",
         ["Lower asymptotic growth (e.g., O(log N) or O(N))", "Always O(N!)", "Unbounded recursion", "Ignoring input size"], 0),
        (f"In {topic}, why are edge cases tested first?",
         ["They expose hidden bugs early", "They make code slower", "They replace documentation", "They are never needed"], 0),
        (f"Which practice improves retention for {subject} exams the most?",
         ["Spaced repetition with timed quizzes", "Cramming 1 hour before exam", "Highlighting every sentence", "Skipping past papers"], 0),
        (f"What role do diagrams play when explaining {topic}?",
         ["Clarify relationships and flow quickly", "Hide missing logic", "Increase page count only", "Replace definitions"], 0),
        (f"When debugging an issue related to {topic}, what should you do first?",
         ["Reproduce and isolate the failure", "Rewrite the entire project", "Delete logs", "Ignore error messages"], 0),
        (f"Which trade-off is most common in {subject} system design?",
         ["Speed vs memory usage", "Fonts vs colors", "File name vs folder", "Keyboard vs mouse"], 0),
        (f"How does peer testing help master {topic}?",
         ["Exposes blind spots under time pressure", "Lowers focus", "Prevents learning", "Eliminates practice"], 0),
        (f"In a {difficulty} {subject} problem, breaking it into subproblems is called:",
         ["Decomposition", "Duplication", "Obfuscation", "Hardcoding"], 0),
        (f"Why is measuring performance important in {topic}?",
         ["Validates improvements with real data", "Replaces correctness", "Removes requirements", "Prevents collaboration"], 0),
        (f"Which habit leads to the highest accuracy in 15-second timed questions on {topic}?",
         ["Reading the core constraint before scanning options", "Guessing immediately", "Skipping every question", "Overthinking after time ends"], 0),
        (f"When reviewing a mistake made in a {subject} quiz, you should:",
         ["Read the explanation and retry later", "Ignore it completely", "Delete your notes", "Stop practicing"], 0),
        (f"What defines true mastery of {topic} at the {difficulty} level?",
         ["Applying concepts accurately to unfamiliar scenarios", "Recognizing the title only", "Reading once", "Copying answers"], 0),
    ]
    out = []
    for i, (q, opts, correct) in enumerate(base_concepts, 1):
        out.append({
            "id": i,
            "question": q,
            "options": opts,
            "correct": correct,
            "explanation": f"Key concept for {topic} ({subject}) at {difficulty} level.",
        })
    return out


def _serialize(room: BattleRoom, include_questions: bool = True) -> dict:
    questions = []
    if include_questions:
        try:
            questions = json.loads(room.questions_json or "[]")
        except Exception:
            questions = []
    winner = None
    if room.status == "finished":
        if room.host_score > room.guest_score:
            winner = room.host_name
        elif room.guest_score > room.host_score:
            winner = room.guest_name
        else:
            winner = "Tie"
    return {
        "code": room.code,
        "host_id": room.host_id,
        "host_name": room.host_name,
        "guest_id": room.guest_id,
        "guest_name": room.guest_name or "",
        "subject": room.subject,
        "topic": room.topic,
        "difficulty": room.difficulty,
        "host_score": room.host_score,
        "guest_score": room.guest_score,
        "host_finished": bool(room.host_finished),
        "guest_finished": bool(room.guest_finished),
        "status": room.status,
        "winner": winner,
        "question_count": 15,
        "questions": questions,
        "created_at": room.created_at.isoformat() if room.created_at else None,
    }


@router.post("/create")
async def create_battle_room(
    payload: CreateBattleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    subject = (payload.subject or "Computer Science").strip()
    topic = (payload.topic or "General Review").strip()
    difficulty = (payload.difficulty or "Medium").strip()
    content = (payload.content or "").strip()

    questions: List[Dict] = []

    # 1. Pull pre-generated quiz questions already saved in the database first
    topics_map = {
        t.id: t.title
        for t in (await db.execute(select(AceTopic).where(AceTopic.user_id == current_user.id))).scalars().all()
    }
    summaries = list(
        (await db.execute(select(AceTopicSummary).where(AceTopicSummary.user_id == current_user.id))).scalars().all()
    )
    session_qs = list(
        (await db.execute(select(AceQuizSessionQuestion).where(AceQuizSessionQuestion.user_id == current_user.id))).scalars().all()
    )

    topic_lower = topic.lower()
    seen_q = set()
    db_matched: List[Dict] = []
    db_other: List[Dict] = []

    def _add_db_q(q_text: str, opts: List[str], correct_ans: str, explanation: str, t_title: str):
        if not q_text or not opts or q_text.lower() in seen_q:
            return
        seen_q.add(q_text.lower())
        correct_idx = 0
        for idx, o in enumerate(opts):
            if str(o).strip().lower() == str(correct_ans or "").strip().lower():
                correct_idx = idx
                break
        item = {
            "id": len(db_matched) + len(db_other) + 1,
            "question": q_text,
            "options": [str(o) for o in opts[:4]],
            "correct": correct_idx,
            "explanation": explanation or f"From saved {t_title} quiz.",
        }
        if topic_lower in t_title.lower() or topic_lower in q_text.lower():
            db_matched.append(item)
        else:
            db_other.append(item)

    for s in summaries:
        t_title = topics_map.get(s.topic_id, s.title or "")
        for q in s.quiz_questions or []:
            _add_db_q(
                (q.get("question") or "").strip(),
                q.get("options") or [],
                q.get("correct_answer") or "",
                q.get("explanation") or "",
                t_title,
            )

    for sq in session_qs:
        t_title = topics_map.get(sq.topic_id, "") if sq.topic_id else ""
        _add_db_q(
            (sq.question_text or "").strip(),
            sq.options or [],
            sq.correct_answer or "",
            sq.explanation or "",
            t_title,
        )

    questions = (db_matched + db_other)[:15]

    # 2. Only call AI if DB had fewer than 15 questions
    if len(questions) < 15:
        try:
            ai_qs = await asyncio.wait_for(
                generate_quiz(
                    f"{topic} ({difficulty} difficulty)",
                    subject,
                    count=15 - len(questions),
                    content=content[:4000],
                ),
                timeout=10.0,
            )
            if isinstance(ai_qs, list) and ai_qs:
                for q in ai_qs:
                    q["id"] = len(questions) + 1
                    questions.append(q)
        except (asyncio.TimeoutError, Exception):
            pass

    if len(questions) < 15:
        fallback = _fallback_15_questions(subject, topic, difficulty)
        needed = 15 - len(questions)
        for i, q in enumerate(fallback[:needed]):
            q["id"] = len(questions) + i + 1
            questions.append(q)
    for idx, q in enumerate(questions[:15], 1):
        q["id"] = idx
    questions = questions[:15]

    code = _gen_code()
    for _ in range(5):
        exists = (await db.execute(select(BattleRoom).where(BattleRoom.code == code))).scalars().first()
        if not exists:
            break
        code = _gen_code()

    room = BattleRoom(
        code=code,
        host_id=current_user.id,
        host_name=current_user.name or "Player 1",
        subject=subject,
        topic=topic,
        difficulty=difficulty,
        questions_json=json.dumps(questions),
        status="waiting",
    )
    db.add(room)
    await db.commit()
    await db.refresh(room)
    return _serialize(room)


@router.post("/join/{code}")
async def join_battle_room(
    code: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    clean = (code or "").strip().upper()
    stmt = select(BattleRoom).where(BattleRoom.code == clean)
    room = (await db.execute(stmt)).scalars().first()
    if not room:
        raise HTTPException(status_code=404, detail="Battle room not found. Check the 6-character code.")

    if room.host_id == current_user.id:
        return _serialize(room)

    if room.guest_id and room.guest_id != current_user.id:
        raise HTTPException(status_code=409, detail="This battle room already has two players.")

    room.guest_id = current_user.id
    room.guest_name = current_user.name or "Player 2"
    if room.status == "waiting":
        room.status = "active"
    await db.commit()
    await db.refresh(room)
    return _serialize(room)


@router.get("/leaderboard")
async def get_battle_leaderboard(
    db: AsyncSession = Depends(get_db),
):
    stmt = select(BattleRoom).where(BattleRoom.status == "finished").order_by(BattleRoom.created_at.desc()).limit(100)
    rooms = (await db.execute(stmt)).scalars().all()
    stats: Dict[str, dict] = {}
    for r in rooms:
        for name, score, opp_score in (
            (r.host_name, r.host_score, r.guest_score),
            (r.guest_name or "", r.guest_score, r.host_score),
        ):
            if not name:
                continue
            entry = stats.setdefault(name, {"name": name, "wins": 0, "matches": 0, "total_score": 0})
            entry["matches"] += 1
            entry["total_score"] += int(score or 0)
            if (score or 0) > (opp_score or 0):
                entry["wins"] += 1
    ranked = sorted(stats.values(), key=lambda x: (x["wins"], x["total_score"]), reverse=True)
    return ranked[:20]


@router.get("/{code}")
async def get_battle_room(
    code: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    clean = (code or "").strip().upper()
    stmt = select(BattleRoom).where(BattleRoom.code == clean)
    room = (await db.execute(stmt)).scalars().first()
    if not room:
        raise HTTPException(status_code=404, detail="Battle room not found.")
    return _serialize(room)


@router.post("/{code}/submit")
async def submit_battle_score(
    code: str,
    payload: SubmitBattleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    clean = (code or "").strip().upper()
    stmt = select(BattleRoom).where(BattleRoom.code == clean)
    room = (await db.execute(stmt)).scalars().first()
    if not room:
        raise HTTPException(status_code=404, detail="Battle room not found.")

    score = max(0, min(15, int(payload.score)))
    if current_user.id == room.host_id:
        room.host_score = score
        if payload.finished:
            room.host_finished = True
    elif current_user.id == room.guest_id:
        room.guest_score = score
        if payload.finished:
            room.guest_finished = True
    else:
        raise HTTPException(status_code=403, detail="You are not a participant in this battle room.")

    if room.host_finished and room.guest_finished:
        room.status = "finished"

    await db.commit()
    await db.refresh(room)
    return _serialize(room)

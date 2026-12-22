from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base
from backend.app.core.config import settings


def get_async_database_config(url: str) -> tuple[str, dict]:
    """Adapt provider URLs to SQLAlchemy's asyncpg driver options."""
    url = (url or "").strip().strip('"').strip("'")
    if url.startswith("postgres://"):
        url = "postgresql://" + url.removeprefix("postgres://")

    parsed = make_url(url)
    if parsed.drivername in {"postgres", "postgresql"}:
        parsed = parsed.set(drivername="postgresql+asyncpg")

    if parsed.drivername == "postgresql+asyncpg":
        # Neon supplies libpq parameters. asyncpg does not accept
        # channel_binding, and expects TLS via its `ssl` argument rather than
        # libpq's `sslmode` URL parameter.
        query = dict(parsed.query)
        sslmode = query.pop("sslmode", None)
        query.pop("channel_binding", None)
        parsed = parsed.set(query=query)
        return parsed.render_as_string(hide_password=False), (
            {"ssl": sslmode} if sslmode else {}
        )

    return url, {"check_same_thread": False} if "sqlite" in url else {}


DATABASE_URL, DATABASE_CONNECT_ARGS = get_async_database_config(settings.DATABASE_URL)

# Create async engine
engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    connect_args=DATABASE_CONNECT_ARGS,
)

# Session factory
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

Base = declarative_base()

async def get_db():
    """Dependency for yielding async database sessions."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()

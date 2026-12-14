import os
from datetime import datetime, timezone
from dotenv import load_dotenv
from sqlalchemy import JSON, DateTime, create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, Session

load_dotenv()
url = os.getenv("DATABASE_URL", "sqlite:///./agriculture.db")
if url.startswith("postgresql://"):
    url = url.replace("postgresql://", "postgresql+psycopg://", 1)
engine = create_engine(url, pool_pre_ping=True)

class Base(DeclarativeBase):
    pass

class Prediction(Base):
    __tablename__ = "predictions"
    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str]
    inputs: Mapped[dict] = mapped_column(JSON)
    result: Mapped[dict] = mapped_column(JSON)
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc))

def init_db():
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    if "predictions" in tables:
        columns = {col["name"] for col in inspector.get_columns("predictions")}
        if "farm_id" in columns:
            with engine.begin() as conn:
                if engine.dialect.name == "sqlite":
                    conn.execute(text("ALTER TABLE predictions RENAME TO predictions_legacy"))
                    Prediction.__table__.create(bind=conn)
                    conn.execute(text(
                        "INSERT INTO predictions (id, kind, inputs, result, created) "
                        "SELECT id, kind, inputs, result, created FROM predictions_legacy"
                    ))
                    conn.execute(text("DROP TABLE predictions_legacy"))
                else:
                    conn.execute(text("ALTER TABLE predictions DROP COLUMN farm_id CASCADE"))
    Base.metadata.create_all(engine)

def session():
    with Session(engine) as db:
        yield db

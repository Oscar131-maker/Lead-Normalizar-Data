from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app import models

# Insert rows in fixed-size batches so a single upload never builds one
# giant INSERT (and never keeps the whole file resident as one Python
# list either — the caller streams rows in from the parser generator).
ROW_BATCH_SIZE = 1000


def create_session_with_rows(
    db: Session,
    title: str,
    filename: str,
    columns: list[str],
    row_iterator,
) -> models.UploadSession:
    session = models.UploadSession(
        title=title,
        original_filename=filename,
        num_rows=0,
        num_cols=len(columns),
        columns=columns,
    )
    db.add(session)
    db.flush()  # assign session.id without committing yet

    total = 0
    batch: list[dict] = []
    for row in row_iterator:
        batch.append({"session_id": session.id, "row_index": total, "data": row})
        total += 1
        if len(batch) >= ROW_BATCH_SIZE:
            db.bulk_insert_mappings(models.UploadRow, batch)
            batch = []
    if batch:
        db.bulk_insert_mappings(models.UploadRow, batch)

    session.num_rows = total
    db.commit()
    db.refresh(session)
    return session


def list_sessions(db: Session) -> list[models.UploadSession]:
    stmt = select(models.UploadSession).order_by(models.UploadSession.created_at.desc())
    return list(db.scalars(stmt).all())


def get_session(db: Session, session_id: str) -> models.UploadSession | None:
    return db.get(models.UploadSession, session_id)


def get_rows_page(db: Session, session_id: str, offset: int, limit: int) -> list[dict]:
    stmt = (
        select(models.UploadRow.row_index, models.UploadRow.data, models.UploadRow.copied)
        .where(models.UploadRow.session_id == session_id)
        .order_by(models.UploadRow.row_index)
        .offset(offset)
        .limit(limit)
    )
    return [
        {"index": row_index, "data": data, "copied": copied}
        for row_index, data, copied in db.execute(stmt).all()
    ]


def set_row_copied(db: Session, session_id: str, row_index: int, copied: bool) -> bool:
    stmt = (
        update(models.UploadRow)
        .where(models.UploadRow.session_id == session_id, models.UploadRow.row_index == row_index)
        .values(copied=copied)
    )
    result = db.execute(stmt)
    db.commit()
    return result.rowcount > 0


def rename_session(db: Session, session: models.UploadSession, title: str) -> models.UploadSession:
    session.title = title
    db.commit()
    db.refresh(session)
    return session


def delete_session(db: Session, session: models.UploadSession) -> None:
    db.execute(delete(models.UploadRow).where(models.UploadRow.session_id == session.id))
    db.delete(session)
    db.commit()

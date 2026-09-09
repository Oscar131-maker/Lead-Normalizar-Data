import itertools
import os

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from app import crud, schemas
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.parser import iter_rows_from_upload

router = APIRouter(
    prefix="/api/sessions",
    tags=["sessions"],
    dependencies=[Depends(get_current_user)],
)


@router.post("/upload", response_model=schemas.SessionMeta)
async def upload_file(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Falta el archivo.")

    content = await file.read()
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"El archivo supera el límite de {settings.MAX_UPLOAD_MB} MB.",
        )

    columns, row_iterator = iter_rows_from_upload(file.filename, content)

    first_row = next(row_iterator, None)
    if first_row is None:
        raise HTTPException(status_code=400, detail="El archivo no contiene filas de datos.")
    full_iterator = itertools.chain([first_row], row_iterator)

    title = os.path.splitext(file.filename)[0]
    session = crud.create_session_with_rows(
        db, title=title, filename=file.filename, columns=columns, row_iterator=full_iterator
    )
    return session


@router.get("", response_model=list[schemas.SessionSummary])
def get_sessions(db: Session = Depends(get_db)):
    return crud.list_sessions(db)


@router.get("/{session_id}", response_model=schemas.SessionMeta)
def get_session_meta(session_id: str, db: Session = Depends(get_db)):
    session = crud.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Sesión no encontrada.")
    return session


@router.get("/{session_id}/rows", response_model=schemas.RowsPage)
def get_session_rows(
    session_id: str,
    offset: int = Query(0, ge=0),
    limit: int = Query(500, ge=1, le=2000),
    db: Session = Depends(get_db),
):
    session = crud.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Sesión no encontrada.")
    rows = crud.get_rows_page(db, session_id, offset, limit)
    return schemas.RowsPage(offset=offset, limit=limit, total=session.num_rows, rows=rows)


@router.patch("/{session_id}/rows/{row_index}", response_model=schemas.RowCopiedUpdate)
def update_row_copied(
    session_id: str,
    row_index: int,
    payload: schemas.RowCopiedUpdate,
    db: Session = Depends(get_db),
):
    session = crud.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Sesión no encontrada.")
    found = crud.set_row_copied(db, session_id, row_index, payload.copied)
    if not found:
        raise HTTPException(status_code=404, detail="Fila no encontrada.")
    return payload


@router.patch("/{session_id}", response_model=schemas.SessionSummary)
def rename_session(session_id: str, payload: schemas.SessionRename, db: Session = Depends(get_db)):
    session = crud.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Sesión no encontrada.")
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="El título no puede estar vacío.")
    return crud.rename_session(db, session, title)


@router.delete("/{session_id}", status_code=204)
def delete_session(session_id: str, db: Session = Depends(get_db)):
    session = crud.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Sesión no encontrada.")
    crud.delete_session(db, session)
    return None

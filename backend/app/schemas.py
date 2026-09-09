from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SessionSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    original_filename: str
    num_rows: int
    num_cols: int
    created_at: datetime
    updated_at: datetime


class SessionMeta(SessionSummary):
    columns: list[str]


class RowItem(BaseModel):
    index: int
    data: dict
    copied: bool


class RowsPage(BaseModel):
    offset: int
    limit: int
    total: int
    rows: list[RowItem]


class RowCopiedUpdate(BaseModel):
    copied: bool = True


class SessionRename(BaseModel):
    title: str


class LoginRequest(BaseModel):
    username: str
    password: str


class AuthUser(BaseModel):
    username: str

from __future__ import annotations

from datetime import date
from typing import Optional

from pydantic import BaseModel


class ProfitEntryIn(BaseModel):
    entry_date: date
    amount: float


class ProfitSyncRequest(BaseModel):
    email: str
    name: Optional[str] = None
    year: int
    entries: list[ProfitEntryIn]


class ProfitEntriesRequest(BaseModel):
    email: str
    name: Optional[str] = None
    year: int


class ProfitEntryOut(BaseModel):
    entry_date: date
    amount: float


class ProfitEntriesResponse(BaseModel):
    year: int
    entries: list[ProfitEntryOut]

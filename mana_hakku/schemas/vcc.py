"""Village Command Centre request schemas."""

from typing import Any

from pydantic import BaseModel, Field


class VccFormRequest(BaseModel):
    idempotency_key: str = Field(min_length=8, max_length=120)
    consent: bool
    data: dict[str, Any]


class IntegrationStatusRequest(BaseModel):
    status: str
    note: str | None = None

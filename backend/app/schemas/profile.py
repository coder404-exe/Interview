"""Pydantic schemas for StudentProfile."""
from __future__ import annotations
import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, HttpUrl, field_validator, model_validator
import re


class ProfileBase(BaseModel):
    first_name: str
    last_name: str
    phone: Optional[str] = None
    college: Optional[str] = None
    degree: Optional[str] = None
    branch: Optional[str] = None
    graduation_year: Optional[int] = None
    experience_level: Optional[str] = None
    bio: Optional[str] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    target_role: Optional[str] = None
    target_companies: Optional[list[str]] = None

    @field_validator("first_name", "last_name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name cannot be empty")
        return v

    @field_validator("graduation_year")
    @classmethod
    def graduation_year_valid(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and not (2000 <= v <= 2040):
            raise ValueError("Graduation year must be between 2000 and 2040")
        return v

    @field_validator("experience_level")
    @classmethod
    def experience_level_valid(cls, v: Optional[str]) -> Optional[str]:
        allowed = {None, "fresher", "intern", "1-2 years", "3-5 years", "5+ years"}
        if v not in allowed:
            raise ValueError(f"experience_level must be one of {allowed}")
        return v


class ProfileCreate(ProfileBase):
    pass


class ProfileUpdate(BaseModel):
    """All fields optional for PATCH."""
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None
    college: Optional[str] = None
    degree: Optional[str] = None
    branch: Optional[str] = None
    graduation_year: Optional[int] = None
    experience_level: Optional[str] = None
    bio: Optional[str] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    target_role: Optional[str] = None
    target_companies: Optional[list[str]] = None


class ProfileResponse(ProfileBase):
    id: uuid.UUID
    user_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

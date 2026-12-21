from typing import Optional
import re
from pydantic import BaseModel, Field, create_model, field_validator
from ml.features import FEATURES

_fields = {k: (float, Field(default=float(v[3]), ge=-1000, le=1000)) for k, v in FEATURES.items()}
StudentFeatures = create_model("StudentFeatures", **_fields)


class FeedbackIn(BaseModel):
    prediction_id: str
    actual: int = Field(ge=0, le=1, description="1 = student really was at risk")


class StudentProfileIn(BaseModel):
    student_phone: str = Field(default="", max_length=25)
    guardian_name: str = Field(default="", max_length=120)
    guardian_email: str = Field(default="", max_length=254)
    guardian_phone: str = Field(default="", max_length=25)

    @field_validator("student_phone", "guardian_phone", mode="before")
    @classmethod
    def clean_phone(cls, value):
        value = value.strip() if isinstance(value, str) else value
        if value and (
            not isinstance(value, str)
            or not re.fullmatch(r"[0-9+().\- ]{7,25}", value)
            or not 7 <= len(re.sub(r"\D", "", value)) <= 15
        ):
            raise ValueError("Enter a phone number using digits and common phone punctuation")
        return value

    @field_validator("guardian_name", mode="before")
    @classmethod
    def clean_guardian_name(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if any(ord(char) < 32 for char in value):
                raise ValueError("Name contains invalid characters")
        return value

    @field_validator("guardian_email", mode="before")
    @classmethod
    def clean_guardian_email(cls, value):
        value = value.strip().lower() if isinstance(value, str) else value
        if value and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("Enter a valid email address")
        return value


class StudentReportIn(BaseModel):
    student_name: str = Field(min_length=1, max_length=120)
    student_id: str = Field(min_length=1, max_length=64)
    student_email: str = Field(default="", max_length=254)
    student_phone: str = Field(default="", max_length=25)
    guardian_name: str = Field(default="", max_length=120)
    guardian_email: str = Field(default="", max_length=254)
    guardian_phone: str = Field(default="", max_length=25)
    note: str = Field(min_length=1, max_length=1000)

    @field_validator("student_name", "student_id", "guardian_name", "student_email", "guardian_email", mode="before")
    @classmethod
    def trim_text(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if any(ord(char) < 32 for char in value):
                raise ValueError("Text contains invalid characters")
        return value

    @field_validator("note", mode="before")
    @classmethod
    def clean_note(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if any(ord(char) < 32 and char not in "\n\t" for char in value):
                raise ValueError("Text contains invalid characters")
        return value

    @field_validator("student_email", "guardian_email", mode="after")
    @classmethod
    def valid_email(cls, value):
        if value and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("Enter a valid email address")
        return value.lower() if value else value

    @field_validator("student_phone", "guardian_phone", mode="before")
    @classmethod
    def valid_phone(cls, value):
        value = value.strip() if isinstance(value, str) else value
        if value and (
            not isinstance(value, str)
            or not re.fullmatch(r"[0-9+().\- ]{7,25}", value)
            or not 7 <= len(re.sub(r"\D", "", value)) <= 15
        ):
            raise ValueError("Enter a phone number using digits and common phone punctuation")
        return value

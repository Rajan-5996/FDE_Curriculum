"""The shape of a customer profile. Small and fixed on purpose, so it can be shown and edited by the customer."""

from pydantic import BaseModel, Field


class Preferences(BaseModel):
    language: str | None = Field(default=None, description="Language the customer writes in or asks for")
    tone: str | None = Field(default=None, description="For example brief, detailed, formal, friendly")
    contact_method: str | None = Field(default=None, description="For example email, phone, chat")


class Profile(BaseModel):
    summary: str = Field(
        default="", description="What is useful to know about this customer, at most 120 words"
    )
    preferences: Preferences = Field(default_factory=Preferences)
    recurring_issues: list[str] = Field(default_factory=list, description="Problems that keep coming back; at most 5")

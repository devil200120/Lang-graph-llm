"""
Pydantic schemas for API request/response validation
"""
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


# HCP Schemas
class HCPBase(BaseModel):
    name: str
    specialty: Optional[str] = None
    institution: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None


class HCPCreate(HCPBase):
    pass


class HCPResponse(HCPBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# Interaction Schemas
class InteractionBase(BaseModel):
    hcp_id: int
    interaction_type: str = Field(
        ..., description="Type of interaction: Meeting, Call, Email, Conference, Virtual Meeting")
    date: datetime
    time: Optional[str] = None
    attendees: Optional[str] = None
    topics_discussed: Optional[str] = None
    materials_shared: Optional[List[str]] = []
    samples_distributed: Optional[List[str]] = []
    sentiment: Optional[str] = "Neutral"
    outcomes: Optional[str] = None
    follow_up_actions: Optional[str] = None


class InteractionCreate(InteractionBase):
    pass


class InteractionUpdate(BaseModel):
    hcp_id: Optional[int] = None
    interaction_type: Optional[str] = None
    date: Optional[datetime] = None
    time: Optional[str] = None
    attendees: Optional[str] = None
    topics_discussed: Optional[str] = None
    materials_shared: Optional[List[str]] = None
    samples_distributed: Optional[List[str]] = None
    sentiment: Optional[str] = None
    outcomes: Optional[str] = None
    follow_up_actions: Optional[str] = None


class InteractionResponse(InteractionBase):
    id: int
    ai_summary: Optional[str] = None
    ai_suggested_actions: Optional[List[str]] = None
    created_at: datetime
    updated_at: datetime
    hcp: Optional[HCPResponse] = None

    class Config:
        from_attributes = True


# Material Schemas
class MaterialResponse(BaseModel):
    id: int
    name: str
    type: Optional[str] = None
    product: Optional[str] = None
    description: Optional[str] = None

    class Config:
        from_attributes = True


# Sample Schemas
class SampleResponse(BaseModel):
    id: int
    name: str
    product: Optional[str] = None
    quantity_available: int
    description: Optional[str] = None

    class Config:
        from_attributes = True


# Follow-up Schemas
class FollowUpBase(BaseModel):
    interaction_id: Optional[int] = None
    hcp_id: Optional[int] = None
    task: str
    due_date: Optional[datetime] = None
    status: str = "Pending"
    priority: str = "Medium"


class FollowUpCreate(FollowUpBase):
    pass


class FollowUpResponse(FollowUpBase):
    id: int
    created_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# Chat Schemas for AI Assistant
class ChatMessage(BaseModel):
    role: str = Field(..., description="Either 'user' or 'assistant'")
    content: str


class ChatRequest(BaseModel):
    message: str
    conversation_history: Optional[List[ChatMessage]] = []


class ChatResponse(BaseModel):
    response: str
    action_taken: Optional[str] = None
    data: Optional[dict] = None


# Voice Note Schema
class VoiceNoteRequest(BaseModel):
    transcript: str
    hcp_id: Optional[int] = None

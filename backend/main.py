"""
FastAPI Backend for HCP CRM System
Main application with REST API endpoints
"""
import re
import json
from typing import Optional, List
from pydantic import BaseModel
from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from database import init_db, get_db, seed_data, HCP, Interaction, Material, Sample, FollowUp
from schemas import (
    HCPCreate, HCPResponse,
    InteractionCreate, InteractionUpdate, InteractionResponse,
    MaterialResponse, SampleResponse,
    FollowUpCreate, FollowUpResponse,
    ChatRequest, ChatResponse,
    VoiceNoteRequest
)
from agent import process_message, tools

# Initialize FastAPI app
app = FastAPI(
    title="HCP CRM API",
    description="AI-First CRM System for Healthcare Professional Interactions",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Startup event
@app.on_event("startup")
async def startup_event():
    """Initialize database on startup"""
    init_db()
    seed_data()
    print("Database initialized and seeded!")


# ==================== HCP ENDPOINTS ====================
@app.get("/api/hcps", response_model=List[HCPResponse], tags=["HCPs"])
def get_hcps(
    search: Optional[str] = None,
    specialty: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Get all HCPs with optional filtering"""
    query = db.query(HCP)

    if search:
        query = query.filter(
            (HCP.name.ilike(f"%{search}%")) |
            (HCP.institution.ilike(f"%{search}%"))
        )

    if specialty:
        query = query.filter(HCP.specialty.ilike(f"%{specialty}%"))

    return query.offset(skip).limit(limit).all()


@app.get("/api/hcps/{hcp_id}", response_model=HCPResponse, tags=["HCPs"])
def get_hcp(hcp_id: int, db: Session = Depends(get_db)):
    """Get a specific HCP by ID"""
    hcp = db.query(HCP).filter(HCP.id == hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=404, detail="HCP not found")
    return hcp


@app.post("/api/hcps", response_model=HCPResponse, tags=["HCPs"])
def create_hcp(hcp: HCPCreate, db: Session = Depends(get_db)):
    """Create a new HCP"""
    db_hcp = HCP(**hcp.dict())
    db.add(db_hcp)
    db.commit()
    db.refresh(db_hcp)
    return db_hcp


# ==================== INTERACTION ENDPOINTS ====================
@app.get("/api/interactions", response_model=List[InteractionResponse], tags=["Interactions"])
def get_interactions(
    hcp_id: Optional[int] = None,
    interaction_type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Get all interactions with optional filtering"""
    query = db.query(Interaction)

    if hcp_id:
        query = query.filter(Interaction.hcp_id == hcp_id)

    if interaction_type:
        query = query.filter(Interaction.interaction_type == interaction_type)

    if start_date:
        try:
            start = datetime.strptime(start_date, "%Y-%m-%d")
            query = query.filter(Interaction.date >= start)
        except:
            pass

    if end_date:
        try:
            end = datetime.strptime(end_date, "%Y-%m-%d")
            query = query.filter(Interaction.date <= end)
        except:
            pass

    interactions = query.order_by(
        Interaction.date.desc()).offset(skip).limit(limit).all()

    # Load HCP data for each interaction
    for interaction in interactions:
        interaction.hcp = db.query(HCP).filter(
            HCP.id == interaction.hcp_id).first()

    return interactions


@app.get("/api/interactions/{interaction_id}", response_model=InteractionResponse, tags=["Interactions"])
def get_interaction(interaction_id: int, db: Session = Depends(get_db)):
    """Get a specific interaction by ID"""
    interaction = db.query(Interaction).filter(
        Interaction.id == interaction_id).first()
    if not interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")
    interaction.hcp = db.query(HCP).filter(
        HCP.id == interaction.hcp_id).first()
    return interaction


@app.post("/api/interactions", response_model=InteractionResponse, tags=["Interactions"])
def create_interaction(interaction: InteractionCreate, db: Session = Depends(get_db)):
    """Create a new interaction"""
    # Verify HCP exists
    hcp = db.query(HCP).filter(HCP.id == interaction.hcp_id).first()
    if not hcp:
        raise HTTPException(status_code=404, detail="HCP not found")

    db_interaction = Interaction(
        hcp_id=interaction.hcp_id,
        interaction_type=interaction.interaction_type,
        date=interaction.date,
        time=interaction.time,
        attendees=interaction.attendees,
        topics_discussed=interaction.topics_discussed,
        materials_shared=interaction.materials_shared or [],
        samples_distributed=interaction.samples_distributed or [],
        sentiment=interaction.sentiment,
        outcomes=interaction.outcomes,
        follow_up_actions=interaction.follow_up_actions
    )

    # Generate AI summary
    db_interaction.ai_summary = f"Interaction with {hcp.name} ({interaction.interaction_type}). Topics: {interaction.topics_discussed or 'N/A'}. Sentiment: {interaction.sentiment}."

    db.add(db_interaction)
    db.commit()
    db.refresh(db_interaction)
    db_interaction.hcp = hcp
    return db_interaction


@app.put("/api/interactions/{interaction_id}", response_model=InteractionResponse, tags=["Interactions"])
def update_interaction(
    interaction_id: int,
    interaction: InteractionUpdate,
    db: Session = Depends(get_db)
):
    """Update an existing interaction"""
    db_interaction = db.query(Interaction).filter(
        Interaction.id == interaction_id).first()
    if not db_interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")

    update_data = interaction.dict(exclude_unset=True)
    for field, value in update_data.items():
        if value is not None:
            setattr(db_interaction, field, value)

    db_interaction.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(db_interaction)
    db_interaction.hcp = db.query(HCP).filter(
        HCP.id == db_interaction.hcp_id).first()
    return db_interaction


@app.delete("/api/interactions/{interaction_id}", tags=["Interactions"])
def delete_interaction(interaction_id: int, db: Session = Depends(get_db)):
    """Delete an interaction"""
    interaction = db.query(Interaction).filter(
        Interaction.id == interaction_id).first()
    if not interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")

    db.delete(interaction)
    db.commit()
    return {"message": "Interaction deleted successfully"}


# ==================== MATERIALS & SAMPLES ====================
@app.get("/api/materials", response_model=List[MaterialResponse], tags=["Materials"])
def get_materials(
    search: Optional[str] = None,
    product: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Get all available materials"""
    query = db.query(Material)

    if search:
        query = query.filter(
            (Material.name.ilike(f"%{search}%")) |
            (Material.description.ilike(f"%{search}%"))
        )

    if product:
        query = query.filter(Material.product.ilike(f"%{product}%"))

    return query.all()


@app.get("/api/samples", response_model=List[SampleResponse], tags=["Samples"])
def get_samples(
    search: Optional[str] = None,
    product: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Get all available samples"""
    query = db.query(Sample)

    if search:
        query = query.filter(
            (Sample.name.ilike(f"%{search}%")) |
            (Sample.description.ilike(f"%{search}%"))
        )

    if product:
        query = query.filter(Sample.product.ilike(f"%{product}%"))

    return query.filter(Sample.quantity_available > 0).all()


# ==================== AI CHAT ENDPOINT ====================
@app.post("/api/chat", response_model=ChatResponse, tags=["AI Assistant"])
async def chat(request: ChatRequest):
    """
    Process a chat message through the LangGraph AI agent.
    The agent can:
    - Log new interactions
    - Edit existing interactions
    - Search for HCPs
    - Get interaction history
    - Generate follow-up suggestions
    """
    result = await process_message(
        request.message,
        [{"role": m.role, "content": m.content}
            for m in request.conversation_history] if request.conversation_history else None
    )
    return ChatResponse(**result)


@app.post("/api/voice-summarize", response_model=ChatResponse, tags=["AI Assistant"])
async def summarize_voice_note(request: VoiceNoteRequest):
    """
    Process a voice note transcript and extract interaction details.
    Uses the AI agent to parse natural language into structured data.
    """
    prompt = f"""Please analyze this voice note transcript and extract relevant interaction details. 
    If it describes an HCP interaction, log it using the appropriate tool.
    
    Transcript: {request.transcript}
    """

    if request.hcp_id:
        prompt += f"\nHCP ID: {request.hcp_id}"

    result = await process_message(prompt)
    return ChatResponse(**result)


# ==================== EXTRACT INTERACTION (NO SAVE) ====================


class ExtractRequest(BaseModel):
    message: str


class ExtractedInteraction(BaseModel):
    hcp_name: Optional[str] = None
    hcp_id: Optional[int] = None
    interaction_type: Optional[str] = None
    date: Optional[str] = None
    time: Optional[str] = None
    attendees: Optional[str] = None
    topics_discussed: Optional[str] = None
    materials_shared: Optional[List[str]] = []
    samples_distributed: Optional[List[str]] = []
    sentiment: Optional[str] = None
    outcomes: Optional[str] = None
    follow_up_actions: Optional[str] = None
    confidence: float = 0.0


@app.post("/api/extract-interaction", tags=["AI Assistant"])
async def extract_interaction(request: ExtractRequest, db: Session = Depends(get_db)):
    """
    Extract interaction details from natural language WITHOUT saving to database.
    Returns structured data for form auto-fill preview.
    """
    from langchain_groq import ChatGroq
    import os

    # Get all HCPs for matching
    hcps = db.query(HCP).all()
    hcp_list = [{"id": h.id, "name": h.name, "specialty": h.specialty}
                for h in hcps]

    # Get materials for matching
    materials = db.query(Material).all()
    material_names = [m.name for m in materials]

    llm = ChatGroq(
        model="llama-3.3-70b-versatile",
        temperature=0,
        api_key=os.getenv("GROQ_API_KEY")
    )

    extraction_prompt = f"""Extract interaction details from this message. Return ONLY a valid JSON object.

Available HCPs: {json.dumps(hcp_list)}
Available Materials: {material_names}
Today's date: {datetime.now().strftime("%Y-%m-%d")}

Message: "{request.message}"

Extract and return JSON with these fields:
- hcp_name: string (the healthcare professional's name mentioned, include Dr. title if present)
- hcp_id: number (match from available HCPs list by name, or null if not found)
- interaction_type: string (MUST be one of: "Meeting", "Call", "Email", "Conference", "Virtual Meeting")
- date: string (YYYY-MM-DD format, use today's date "{datetime.now().strftime("%Y-%m-%d")}" if "today" mentioned or not specified)
- time: string (HH:MM 24-hour format, e.g., "12:00" for 12 pm, "09:30" for 9:30 am, "14:00" for 2 pm)
- topics_discussed: string (main topics/products discussed, empty string if none mentioned)
- materials_shared: array of strings (materials mentioned, empty array if none)
- sentiment: string (MUST be one of: "Positive", "Neutral", "Negative")
- outcomes: string (any outcomes or results mentioned, empty string if none)
- follow_up_actions: string (any follow-up tasks mentioned, empty string if none)
- confidence: number (0-1, how confident you are in the extraction)

IMPORTANT: 
- For time, convert to 24-hour HH:MM format (e.g., "12 am" = "00:00", "12 pm" = "12:00", "3 pm" = "15:00")
- Only include fields that are mentioned or can be inferred
- Return ONLY the JSON object, no other text."""

    try:
        response = llm.invoke(extraction_prompt)
        content = response.content.strip()

        # Try to parse JSON from response
        # Handle case where LLM wraps in markdown
        if "```json" in content:
            content = content.split("```json")[1].split("```")[0].strip()
        elif "```" in content:
            content = content.split("```")[1].split("```")[0].strip()

        extracted = json.loads(content)

        # If no date provided, use today
        if not extracted.get("date"):
            extracted["date"] = datetime.now().strftime("%Y-%m-%d")

        # Match HCP name to ID if not matched
        if not extracted.get("hcp_id") and extracted.get("hcp_name"):
            for hcp in hcp_list:
                if hcp["name"].lower() in extracted["hcp_name"].lower() or extracted["hcp_name"].lower() in hcp["name"].lower():
                    extracted["hcp_id"] = hcp["id"]
                    extracted["hcp_name"] = hcp["name"]
                    break

        return {
            "success": True,
            "extracted_data": extracted,
            "message": "Successfully extracted interaction details"
        }

    except Exception as e:
        return {
            "success": False,
            "extracted_data": None,
            "message": f"Could not extract details: {str(e)}"
        }


# ==================== FOLLOW-UPS ====================
@app.get("/api/follow-ups", response_model=List[FollowUpResponse], tags=["Follow-ups"])
def get_follow_ups(
    hcp_id: Optional[int] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Get all follow-up tasks"""
    query = db.query(FollowUp)

    if hcp_id:
        query = query.filter(FollowUp.hcp_id == hcp_id)

    if status:
        query = query.filter(FollowUp.status == status)

    return query.order_by(FollowUp.due_date).all()


@app.post("/api/follow-ups", response_model=FollowUpResponse, tags=["Follow-ups"])
def create_follow_up(follow_up: FollowUpCreate, db: Session = Depends(get_db)):
    """Create a new follow-up task"""
    db_follow_up = FollowUp(**follow_up.dict())
    db.add(db_follow_up)
    db.commit()
    db.refresh(db_follow_up)
    return db_follow_up


# ==================== AGENT INFO ====================
@app.get("/api/agent/tools", tags=["AI Assistant"])
def get_agent_tools():
    """Get information about available AI agent tools"""
    return {
        "tools": [
            {
                "name": "log_interaction",
                "description": "Log a new HCP interaction with details like type, date, topics, sentiment, and outcomes"
            },
            {
                "name": "edit_interaction",
                "description": "Edit an existing interaction record by ID"
            },
            {
                "name": "search_hcp",
                "description": "Search for Healthcare Professionals by name, specialty, or institution"
            },
            {
                "name": "get_interaction_history",
                "description": "Retrieve past interactions for a specific HCP or view recent interactions"
            },
            {
                "name": "generate_follow_up_suggestions",
                "description": "Get AI-powered follow-up recommendations based on interaction history"
            }
        ]
    }


# Health check
@app.get("/health", tags=["Health"])
def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

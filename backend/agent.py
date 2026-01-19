"""
LangGraph AI Agent with 5 tools for HCP CRM
Tools:
1. Log Interaction - Capture and log HCP interaction data
2. Edit Interaction - Modify existing interaction records
3. Search HCP - Search for Healthcare Professionals
4. Get Interaction History - Retrieve past interactions
5. Generate Follow-up Suggestions - AI-powered follow-up recommendations
"""
import os
import json
from typing import TypedDict, Annotated, Sequence, List, Optional
from datetime import datetime, timedelta

from langchain_core.messages import BaseMessage, HumanMessage, AIMessage, ToolMessage, SystemMessage
from langchain_core.tools import tool
from langchain_groq import ChatGroq
from langgraph.graph import StateGraph, END, START
from langgraph.prebuilt import ToolNode
from langgraph.graph.message import add_messages
from sqlalchemy.orm import Session

from database import SessionLocal, HCP, Interaction, Material, Sample, FollowUp
from dotenv import load_dotenv

load_dotenv()


# Initialize Groq LLM
def get_llm():
    return ChatGroq(
        api_key=os.getenv("GROQ_API_KEY"),
        model="llama-3.3-70b-versatile",  # Updated from deprecated gemma2-9b-it
        temperature=0.7,
    )


# Agent State
class AgentState(TypedDict):
    messages: Annotated[Sequence[BaseMessage], add_messages]
    db_session: Optional[Session]


# ==================== TOOL 1: LOG INTERACTION ====================
@tool
def log_interaction(
    hcp_name: str,
    interaction_type: str,
    date: str,
    topics_discussed: str,
    sentiment: str = "Neutral",
    outcomes: str = "",
    attendees: str = "",
    materials_shared: str = "",
    samples_distributed: str = "",
    follow_up_actions: str = ""
) -> str:
    """
    Log a new HCP interaction. This tool captures interaction data including:
    - HCP name (required)
    - Interaction type: Meeting, Call, Email, Conference, Virtual Meeting
    - Date of interaction (YYYY-MM-DD format)
    - Topics discussed during the interaction
    - Sentiment: Positive, Neutral, or Negative
    - Outcomes and follow-up actions

    Use this tool when the user wants to log or record a new interaction with a healthcare professional.
    """
    db = SessionLocal()
    try:
        # Find or create HCP
        hcp = db.query(HCP).filter(HCP.name.ilike(f"%{hcp_name}%")).first()
        if not hcp:
            hcp = HCP(name=hcp_name)
            db.add(hcp)
            db.commit()
            db.refresh(hcp)

        # Parse date
        try:
            interaction_date = datetime.strptime(date, "%Y-%m-%d")
        except:
            interaction_date = datetime.now()

        # Parse materials and samples
        materials_list = [m.strip() for m in materials_shared.split(
            ",") if m.strip()] if materials_shared else []
        samples_list = [s.strip() for s in samples_distributed.split(
            ",") if s.strip()] if samples_distributed else []

        # Create interaction
        interaction = Interaction(
            hcp_id=hcp.id,
            interaction_type=interaction_type,
            date=interaction_date,
            attendees=attendees,
            topics_discussed=topics_discussed,
            materials_shared=materials_list,
            samples_distributed=samples_list,
            sentiment=sentiment,
            outcomes=outcomes,
            follow_up_actions=follow_up_actions,
            ai_summary=f"Interaction with {hcp_name} on {date}. Type: {interaction_type}. Topics: {topics_discussed}. Sentiment: {sentiment}."
        )

        db.add(interaction)
        db.commit()
        db.refresh(interaction)

        # Generate AI suggested actions
        suggested_actions = generate_suggestions(
            interaction_type, sentiment, topics_discussed)
        interaction.ai_suggested_actions = suggested_actions
        db.commit()

        return json.dumps({
            "success": True,
            "message": f"Successfully logged interaction with {hcp_name}",
            "interaction_id": interaction.id,
            "hcp_id": hcp.id,
            "suggested_follow_ups": suggested_actions
        })
    except Exception as e:
        db.rollback()
        return json.dumps({"success": False, "error": str(e)})
    finally:
        db.close()


# ==================== TOOL 2: EDIT INTERACTION ====================
@tool
def edit_interaction(
    interaction_id: int,
    topics_discussed: str = None,
    sentiment: str = None,
    outcomes: str = None,
    follow_up_actions: str = None,
    materials_shared: str = None,
    samples_distributed: str = None
) -> str:
    """
    Edit an existing HCP interaction record. You can modify:
    - Topics discussed
    - Sentiment (Positive, Neutral, Negative)
    - Outcomes
    - Follow-up actions
    - Materials shared
    - Samples distributed

    Use this tool when the user wants to update or modify an existing interaction record.
    Requires the interaction_id to identify which record to update.
    """
    db = SessionLocal()
    try:
        interaction = db.query(Interaction).filter(
            Interaction.id == interaction_id).first()
        if not interaction:
            return json.dumps({"success": False, "error": f"Interaction with ID {interaction_id} not found"})

        # Update fields if provided
        if topics_discussed:
            interaction.topics_discussed = topics_discussed
        if sentiment:
            interaction.sentiment = sentiment
        if outcomes:
            interaction.outcomes = outcomes
        if follow_up_actions:
            interaction.follow_up_actions = follow_up_actions
        if materials_shared:
            interaction.materials_shared = [
                m.strip() for m in materials_shared.split(",") if m.strip()]
        if samples_distributed:
            interaction.samples_distributed = [
                s.strip() for s in samples_distributed.split(",") if s.strip()]

        interaction.updated_at = datetime.utcnow()
        db.commit()

        # Get HCP name for response
        hcp = db.query(HCP).filter(HCP.id == interaction.hcp_id).first()
        hcp_name = hcp.name if hcp else "Unknown"

        return json.dumps({
            "success": True,
            "message": f"Successfully updated interaction #{interaction_id} with {hcp_name}",
            "interaction_id": interaction_id,
            "updated_fields": {
                "topics_discussed": topics_discussed,
                "sentiment": sentiment,
                "outcomes": outcomes,
                "follow_up_actions": follow_up_actions
            }
        })
    except Exception as e:
        db.rollback()
        return json.dumps({"success": False, "error": str(e)})
    finally:
        db.close()


# ==================== TOOL 3: SEARCH HCP ====================
@tool
def search_hcp(query: str, specialty: str = None) -> str:
    """
    Search for Healthcare Professionals (HCPs) by name, specialty, or institution.
    Returns matching HCPs with their details including:
    - Name, specialty, institution
    - Contact information
    - Number of past interactions

    Use this tool when the user wants to find or look up an HCP.
    """
    db = SessionLocal()
    try:
        # Build query
        hcp_query = db.query(HCP)

        if query:
            hcp_query = hcp_query.filter(
                (HCP.name.ilike(f"%{query}%")) |
                (HCP.institution.ilike(f"%{query}%")) |
                (HCP.specialty.ilike(f"%{query}%"))
            )

        if specialty:
            hcp_query = hcp_query.filter(HCP.specialty.ilike(f"%{specialty}%"))

        hcps = hcp_query.limit(10).all()

        results = []
        for hcp in hcps:
            interaction_count = db.query(Interaction).filter(
                Interaction.hcp_id == hcp.id).count()
            results.append({
                "id": hcp.id,
                "name": hcp.name,
                "specialty": hcp.specialty,
                "institution": hcp.institution,
                "email": hcp.email,
                "phone": hcp.phone,
                "interaction_count": interaction_count
            })

        return json.dumps({
            "success": True,
            "count": len(results),
            "hcps": results
        })
    except Exception as e:
        return json.dumps({"success": False, "error": str(e)})
    finally:
        db.close()


# ==================== TOOL 4: GET INTERACTION HISTORY ====================
@tool
def get_interaction_history(hcp_name: str = None, hcp_id: int = None, limit: int = 10) -> str:
    """
    Retrieve interaction history for a specific HCP or all recent interactions.
    Returns details including:
    - Interaction type, date, and time
    - Topics discussed and outcomes
    - Sentiment and follow-up actions
    - AI-generated summaries

    Use this tool when the user wants to see past interactions or interaction history.
    """
    db = SessionLocal()
    try:
        query = db.query(Interaction).join(HCP)

        if hcp_id:
            query = query.filter(Interaction.hcp_id == hcp_id)
        elif hcp_name:
            query = query.filter(HCP.name.ilike(f"%{hcp_name}%"))

        interactions = query.order_by(
            Interaction.date.desc()).limit(limit).all()

        results = []
        for interaction in interactions:
            hcp = db.query(HCP).filter(HCP.id == interaction.hcp_id).first()
            results.append({
                "id": interaction.id,
                "hcp_name": hcp.name if hcp else "Unknown",
                "hcp_specialty": hcp.specialty if hcp else None,
                "interaction_type": interaction.interaction_type,
                "date": interaction.date.strftime("%Y-%m-%d") if interaction.date else None,
                "topics_discussed": interaction.topics_discussed,
                "sentiment": interaction.sentiment,
                "outcomes": interaction.outcomes,
                "follow_up_actions": interaction.follow_up_actions,
                "ai_summary": interaction.ai_summary,
                "materials_shared": interaction.materials_shared,
                "samples_distributed": interaction.samples_distributed
            })

        return json.dumps({
            "success": True,
            "count": len(results),
            "interactions": results
        })
    except Exception as e:
        return json.dumps({"success": False, "error": str(e)})
    finally:
        db.close()


# ==================== TOOL 5: GENERATE FOLLOW-UP SUGGESTIONS ====================
@tool
def generate_follow_up_suggestions(
    hcp_name: str = None,
    hcp_id: int = None,
    interaction_id: int = None
) -> str:
    """
    Generate AI-powered follow-up action suggestions based on interaction history.
    Analyzes past interactions to suggest:
    - Optimal timing for next contact
    - Relevant materials to share
    - Topics to discuss
    - Relationship-building activities

    Use this tool when the user wants suggestions for next steps with an HCP.
    """
    db = SessionLocal()
    try:
        # Get HCP
        if hcp_id:
            hcp = db.query(HCP).filter(HCP.id == hcp_id).first()
        elif hcp_name:
            hcp = db.query(HCP).filter(HCP.name.ilike(f"%{hcp_name}%")).first()
        else:
            return json.dumps({"success": False, "error": "Please provide hcp_name or hcp_id"})

        if not hcp:
            return json.dumps({"success": False, "error": "HCP not found"})

        # Get recent interactions
        interactions = db.query(Interaction).filter(
            Interaction.hcp_id == hcp.id
        ).order_by(Interaction.date.desc()).limit(5).all()

        suggestions = []

        # Analyze interaction patterns
        if interactions:
            last_interaction = interactions[0]
            days_since_last = (
                datetime.now() - last_interaction.date).days if last_interaction.date else 30

            # Time-based suggestions
            if days_since_last > 14:
                suggestions.append({
                    "type": "timing",
                    "priority": "High",
                    "suggestion": f"Schedule follow-up meeting - {days_since_last} days since last interaction",
                    "due_date": (datetime.now() + timedelta(days=3)).strftime("%Y-%m-%d")
                })

            # Sentiment-based suggestions
            sentiments = [i.sentiment for i in interactions if i.sentiment]
            if sentiments and sentiments[0] == "Negative":
                suggestions.append({
                    "type": "relationship",
                    "priority": "High",
                    "suggestion": "Address concerns from last interaction - sentiment was negative",
                    "due_date": (datetime.now() + timedelta(days=2)).strftime("%Y-%m-%d")
                })
            elif sentiments and sentiments[0] == "Positive":
                suggestions.append({
                    "type": "opportunity",
                    "priority": "Medium",
                    "suggestion": "Leverage positive relationship - consider advisory board invitation",
                    "due_date": (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d")
                })

            # Topic-based suggestions
            if last_interaction.topics_discussed:
                suggestions.append({
                    "type": "content",
                    "priority": "Medium",
                    "suggestion": f"Send follow-up materials related to: {last_interaction.topics_discussed[:100]}",
                    "due_date": (datetime.now() + timedelta(days=5)).strftime("%Y-%m-%d")
                })
        else:
            suggestions.append({
                "type": "introduction",
                "priority": "High",
                "suggestion": f"Schedule introductory meeting with {hcp.name}",
                "due_date": (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d")
            })

        # Add specialty-specific suggestion
        if hcp.specialty:
            suggestions.append({
                "type": "content",
                "priority": "Low",
                "suggestion": f"Review latest {hcp.specialty} clinical data to discuss",
                "due_date": (datetime.now() + timedelta(days=14)).strftime("%Y-%m-%d")
            })

        return json.dumps({
            "success": True,
            "hcp_name": hcp.name,
            "hcp_specialty": hcp.specialty,
            "total_interactions": len(interactions),
            "suggestions": suggestions
        })
    except Exception as e:
        return json.dumps({"success": False, "error": str(e)})
    finally:
        db.close()


# Helper function to generate suggestions
def generate_suggestions(interaction_type: str, sentiment: str, topics: str) -> List[str]:
    """Generate follow-up suggestions based on interaction details"""
    suggestions = []

    if sentiment == "Positive":
        suggestions.append("Schedule follow-up meeting in 2 weeks")
        suggestions.append("Consider adding to advisory board invite list")
    elif sentiment == "Negative":
        suggestions.append("Address concerns within 48 hours")
        suggestions.append("Prepare detailed response to objections")
    else:
        suggestions.append("Send thank you email within 24 hours")

    if "efficacy" in topics.lower() or "clinical" in topics.lower():
        suggestions.append("Send relevant clinical trial data")

    if "sample" in topics.lower():
        suggestions.append("Follow up on sample feedback in 1 week")

    if interaction_type == "Meeting":
        suggestions.append("Send meeting summary and next steps")

    return suggestions[:5]  # Limit to 5 suggestions


# List of all tools
tools = [
    log_interaction,
    edit_interaction,
    search_hcp,
    get_interaction_history,
    generate_follow_up_suggestions
]


# ==================== LANGGRAPH AGENT ====================
def create_agent():
    """Create the LangGraph agent with tools"""
    llm = get_llm()
    llm_with_tools = llm.bind_tools(tools)

    # System prompt for the CRM assistant
    system_prompt = """You are an AI assistant for a Healthcare Professional (HCP) CRM system. 
    You help field representatives log and manage their interactions with healthcare professionals.
    
    You have access to the following tools:
    1. log_interaction - Log new HCP interactions
    2. edit_interaction - Edit existing interaction records
    3. search_hcp - Search for healthcare professionals
    4. get_interaction_history - View past interactions
    5. generate_follow_up_suggestions - Get AI-powered follow-up recommendations
    
    When users describe an interaction in natural language, extract the relevant information and use the appropriate tool.
    Always be helpful, professional, and provide clear summaries of actions taken.
    
    For logging interactions, extract:
    - HCP name
    - Interaction type (Meeting, Call, Email, Conference, Virtual Meeting)
    - Date (use today's date if not specified)
    - Topics discussed
    - Sentiment (Positive, Neutral, Negative)
    - Outcomes and follow-up actions
    """

    # Define the agent node
    def agent_node(state: AgentState):
        messages = state["messages"]

        # Add system message at the beginning if not present
        has_system = any(isinstance(m, SystemMessage) for m in messages)
        if not has_system:
            full_messages = [SystemMessage(
                content=system_prompt)] + list(messages)
        else:
            full_messages = list(messages)

        response = llm_with_tools.invoke(full_messages)
        return {"messages": [response]}

    # Define the tool node
    tool_node = ToolNode(tools)

    # Define the conditional edge
    def should_continue(state: AgentState):
        messages = state["messages"]
        last_message = messages[-1]
        if hasattr(last_message, "tool_calls") and last_message.tool_calls:
            return "tools"
        return END

    # Build the graph
    workflow = StateGraph(AgentState)
    workflow.add_node("agent", agent_node)
    workflow.add_node("tools", tool_node)

    workflow.add_edge(START, "agent")
    workflow.add_conditional_edges("agent", should_continue, {
                                   "tools": "tools", END: END})
    workflow.add_edge("tools", "agent")

    return workflow.compile()


# Create the agent instance
agent = create_agent()


async def process_message(message: str, conversation_history: list = None) -> dict:
    """Process a user message through the agent"""
    try:
        # Build messages
        messages = []
        if conversation_history:
            for msg in conversation_history:
                if msg["role"] == "user":
                    messages.append(HumanMessage(content=msg["content"]))
                else:
                    messages.append(AIMessage(content=msg["content"]))

        messages.append(HumanMessage(content=message))

        # Run the agent
        result = agent.invoke({"messages": messages})

        # Extract the response
        final_messages = result["messages"]
        response_content = ""
        action_taken = None
        data = None

        for msg in reversed(final_messages):
            if isinstance(msg, AIMessage):
                response_content = msg.content
                break
            elif isinstance(msg, ToolMessage):
                try:
                    data = json.loads(msg.content)
                    action_taken = msg.name
                except:
                    pass

        return {
            "response": response_content or "I've processed your request.",
            "action_taken": action_taken,
            "data": data
        }
    except Exception as e:
        return {
            "response": f"I encountered an error: {str(e)}. Please try again.",
            "action_taken": None,
            "data": None
        }

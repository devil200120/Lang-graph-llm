"""
Database configuration and models for HCP CRM
"""
from sqlalchemy import create_engine, Column, Integer, String, Text, DateTime, Enum, ForeignKey, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime
import enum
import os
from dotenv import load_dotenv

load_dotenv()

# Database URL - supports both PostgreSQL and SQLite
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./hcp_crm.db")

# Create engine
if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(DATABASE_URL, connect_args={
                           "check_same_thread": False})
else:
    engine = create_engine(DATABASE_URL)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class InteractionType(str, enum.Enum):
    MEETING = "Meeting"
    CALL = "Call"
    EMAIL = "Email"
    CONFERENCE = "Conference"
    VIRTUAL_MEETING = "Virtual Meeting"


class Sentiment(str, enum.Enum):
    POSITIVE = "Positive"
    NEUTRAL = "Neutral"
    NEGATIVE = "Negative"


class HCP(Base):
    """Healthcare Professional model"""
    __tablename__ = "hcps"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    specialty = Column(String(255))
    institution = Column(String(255))
    email = Column(String(255))
    phone = Column(String(50))
    address = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow,
                        onupdate=datetime.utcnow)

    # Relationships
    interactions = relationship("Interaction", back_populates="hcp")


class Interaction(Base):
    """HCP Interaction log model"""
    __tablename__ = "interactions"

    id = Column(Integer, primary_key=True, index=True)
    hcp_id = Column(Integer, ForeignKey("hcps.id"), nullable=False)
    interaction_type = Column(String(50), nullable=False)
    date = Column(DateTime, nullable=False)
    time = Column(String(10))
    attendees = Column(Text)  # JSON string of attendees
    topics_discussed = Column(Text)
    materials_shared = Column(JSON)  # List of materials
    samples_distributed = Column(JSON)  # List of samples
    sentiment = Column(String(20), default="Neutral")
    outcomes = Column(Text)
    follow_up_actions = Column(Text)
    ai_summary = Column(Text)  # AI-generated summary
    ai_suggested_actions = Column(JSON)  # AI-suggested follow-up actions
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow,
                        onupdate=datetime.utcnow)

    # Relationships
    hcp = relationship("HCP", back_populates="interactions")


class Material(Base):
    """Marketing materials model"""
    __tablename__ = "materials"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    type = Column(String(100))  # Brochure, PDF, Video, etc.
    product = Column(String(255))
    description = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)


class Sample(Base):
    """Product samples model"""
    __tablename__ = "samples"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    product = Column(String(255))
    quantity_available = Column(Integer, default=0)
    description = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)


class FollowUp(Base):
    """Follow-up tasks model"""
    __tablename__ = "follow_ups"

    id = Column(Integer, primary_key=True, index=True)
    interaction_id = Column(Integer, ForeignKey("interactions.id"))
    hcp_id = Column(Integer, ForeignKey("hcps.id"))
    task = Column(Text, nullable=False)
    due_date = Column(DateTime)
    # Pending, Completed, Cancelled
    status = Column(String(50), default="Pending")
    priority = Column(String(20), default="Medium")  # Low, Medium, High
    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime)


def init_db():
    """Initialize database tables"""
    Base.metadata.create_all(bind=engine)


def get_db():
    """Get database session"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Seed data function
def seed_data():
    """Seed initial data for testing"""
    db = SessionLocal()
    try:
        # Check if data already exists
        if db.query(HCP).first():
            return

        # Add sample HCPs
        hcps = [
            HCP(name="Dr. Sarah Chen", specialty="Cardiology", institution="City Hospital",
                email="sarah.chen@cityhospital.com", phone="+1-555-0100"),
            HCP(name="Dr. Sarah Smith", specialty="Oncology", institution="City Hospital",
                email="sarah.smith@cityhospital.com", phone="+1-555-0101"),
            HCP(name="Dr. John Doe", specialty="Cardiology", institution="Metro Medical Center",
                email="john.doe@metromedical.com", phone="+1-555-0102"),
            HCP(name="Dr. Emily Johnson", specialty="Neurology", institution="University Hospital",
                email="emily.johnson@universityhospital.com", phone="+1-555-0103"),
            HCP(name="Dr. Michael Chen", specialty="Endocrinology", institution="Regional Health Center",
                email="michael.chen@regionalhc.com", phone="+1-555-0104"),
            HCP(name="Dr. Lisa Williams", specialty="Rheumatology", institution="Community Clinic",
                email="lisa.williams@communityclinic.com", phone="+1-555-0105"),
        ]
        db.add_all(hcps)

        # Add sample materials
        materials = [
            Material(name="OncoBoost Phase III Results PDF", type="PDF",
                     product="OncoBoost", description="Clinical trial results for OncoBoost"),
            Material(name="CardioShield Brochure", type="Brochure",
                     product="CardioShield", description="Product information brochure"),
            Material(name="NeuroCalm Patient Guide", type="Guide",
                     product="NeuroCalm", description="Patient education materials"),
            Material(name="MetaBalance Clinical Data", type="PDF",
                     product="MetaBalance", description="Efficacy and safety data"),
        ]
        db.add_all(materials)

        # Add sample samples
        samples = [
            Sample(name="OncoBoost Starter Kit", product="OncoBoost",
                   quantity_available=50, description="7-day starter pack"),
            Sample(name="CardioShield Sample Pack", product="CardioShield",
                   quantity_available=100, description="14-day sample"),
            Sample(name="NeuroCalm Trial Pack", product="NeuroCalm",
                   quantity_available=75, description="30-day trial"),
        ]
        db.add_all(samples)

        db.commit()
        print("Database seeded successfully!")
    except Exception as e:
        print(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()

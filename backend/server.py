from fastapi import FastAPI, APIRouter, HTTPException, Depends, Response, Cookie, UploadFile, File, Request
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt
import httpx
import io
import gridfs
from pymongo import MongoClient

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# GridFS for file storage
sync_client = MongoClient(mongo_url)
sync_db = sync_client[os.environ['DB_NAME']]
fs = gridfs.GridFS(sync_db)

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# JWT settings
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 7

# Models
class User(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    picture: Optional[str] = None
    password_hash: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Company(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    industry: Optional[str] = None
    location: Optional[str] = None
    website: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CompanyCreate(BaseModel):
    name: str
    industry: Optional[str] = None
    location: Optional[str] = None
    website: Optional[str] = None
    notes: Optional[str] = None

class Application(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    company_id: str
    company_name: str
    position: str
    status: str  # applied, screening, interviewing, offered, rejected, accepted, withdrawn
    applied_date: datetime
    job_url: Optional[str] = None
    salary_range: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ApplicationCreate(BaseModel):
    company_id: str
    company_name: str
    position: str
    status: str = "applied"
    applied_date: datetime
    job_url: Optional[str] = None
    salary_range: Optional[str] = None
    notes: Optional[str] = None

class ApplicationUpdate(BaseModel):
    company_id: Optional[str] = None
    company_name: Optional[str] = None
    position: Optional[str] = None
    status: Optional[str] = None
    applied_date: Optional[datetime] = None
    job_url: Optional[str] = None
    salary_range: Optional[str] = None
    notes: Optional[str] = None

class Interview(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    application_id: str
    company_name: str
    position: str
    round_name: str  # Phone Screen, Technical, Onsite, Final, etc.
    scheduled_date: Optional[datetime] = None
    status: str  # scheduled, completed, cancelled
    interviewer_name: Optional[str] = None
    notes: Optional[str] = None
    feedback: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class InterviewCreate(BaseModel):
    application_id: str
    company_name: str
    position: str
    round_name: str
    scheduled_date: Optional[datetime] = None
    status: str = "scheduled"
    interviewer_name: Optional[str] = None
    notes: Optional[str] = None
    feedback: Optional[str] = None

class InterviewUpdate(BaseModel):
    round_name: Optional[str] = None
    scheduled_date: Optional[datetime] = None
    status: Optional[str] = None
    interviewer_name: Optional[str] = None
    notes: Optional[str] = None
    feedback: Optional[str] = None

class Resume(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    filename: str
    file_id: str  # GridFS file ID
    file_size: int
    content_type: str
    is_primary: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Auth dependency
async def get_current_user(request: Request, session_token: Optional[str] = Cookie(default=None)) -> User:
    token = session_token
    
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ")[1]
    
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    session = await db.user_sessions.find_one({"session_token": token})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    if datetime.fromisoformat(session["expires_at"]) < datetime.now(timezone.utc):
        await db.user_sessions.delete_one({"session_token": token})
        raise HTTPException(status_code=401, detail="Session expired")
    
    user = await db.users.find_one({"id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    if isinstance(user.get('created_at'), str):
        user['created_at'] = datetime.fromisoformat(user['created_at'])
    
    return User(**user)

# Auth routes
@api_router.post("/auth/register")
async def register(user_data: UserRegister):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    password_hash = pwd_context.hash(user_data.password)
    user = User(
        email=user_data.email,
        name=user_data.name,
        password_hash=password_hash
    )
    
    doc = user.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.users.insert_one(doc)
    
    session_token = str(uuid.uuid4())
    expires_at = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    
    session = UserSession(
        user_id=user.id,
        session_token=session_token,
        expires_at=expires_at
    )
    
    session_doc = session.model_dump()
    session_doc['created_at'] = session_doc['created_at'].isoformat()
    session_doc['expires_at'] = session_doc['expires_at'].isoformat()
    await db.user_sessions.insert_one(session_doc)
    
    response = Response(content='{"message": "User registered successfully"}', media_type="application/json")
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=ACCESS_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/"
    )
    
    return response

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not user.get('password_hash'):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not pwd_context.verify(credentials.password, user['password_hash']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    session_token = str(uuid.uuid4())
    expires_at = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    
    session = UserSession(
        user_id=user['id'],
        session_token=session_token,
        expires_at=expires_at
    )
    
    session_doc = session.model_dump()
    session_doc['created_at'] = session_doc['created_at'].isoformat()
    session_doc['expires_at'] = session_doc['expires_at'].isoformat()
    await db.user_sessions.insert_one(session_doc)
    
    response = Response(content='{"message": "Login successful"}', media_type="application/json")
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=ACCESS_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/"
    )
    
    return response

@api_router.get("/auth/google-session")
async def google_session(request: Request):
    session_id = request.headers.get("X-Session-ID")
    if not session_id:
        raise HTTPException(status_code=400, detail="Session ID required")
    
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        
        if response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session")
        
        data = response.json()
    
    user = await db.users.find_one({"email": data["email"]}, {"_id": 0})
    
    if not user:
        new_user = User(
            email=data["email"],
            name=data["name"],
            picture=data.get("picture")
        )
        
        user_doc = new_user.model_dump()
        user_doc['created_at'] = user_doc['created_at'].isoformat()
        await db.users.insert_one(user_doc)
        user_id = new_user.id
    else:
        user_id = user['id']
    
    session_token = data["session_token"]
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    
    session = UserSession(
        user_id=user_id,
        session_token=session_token,
        expires_at=expires_at
    )
    
    session_doc = session.model_dump()
    session_doc['created_at'] = session_doc['created_at'].isoformat()
    session_doc['expires_at'] = session_doc['expires_at'].isoformat()
    await db.user_sessions.insert_one(session_doc)
    
    response = Response(content='{"message": "Google login successful"}', media_type="application/json")
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=7 * 24 * 60 * 60,
        path="/"
    )
    
    return response

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@api_router.post("/auth/logout")
async def logout(response: Response, session_token: Optional[str] = Cookie(default=None)):
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response = Response(content='{"message": "Logged out successfully"}', media_type="application/json")
    response.delete_cookie(key="session_token", path="/")
    return response

# Company routes
@api_router.post("/companies", response_model=Company)
async def create_company(company_data: CompanyCreate, current_user: User = Depends(get_current_user)):
    company = Company(
        user_id=current_user.id,
        **company_data.model_dump()
    )
    
    doc = company.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    await db.companies.insert_one(doc)
    
    return company

@api_router.get("/companies", response_model=List[Company])
async def get_companies(current_user: User = Depends(get_current_user)):
    companies = await db.companies.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    
    for company in companies:
        if isinstance(company.get('created_at'), str):
            company['created_at'] = datetime.fromisoformat(company['created_at'])
        if isinstance(company.get('updated_at'), str):
            company['updated_at'] = datetime.fromisoformat(company['updated_at'])
    
    return companies

@api_router.get("/companies/{company_id}", response_model=Company)
async def get_company(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id, "user_id": current_user.id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    if isinstance(company.get('created_at'), str):
        company['created_at'] = datetime.fromisoformat(company['created_at'])
    if isinstance(company.get('updated_at'), str):
        company['updated_at'] = datetime.fromisoformat(company['updated_at'])
    
    return Company(**company)

@api_router.put("/companies/{company_id}", response_model=Company)
async def update_company(company_id: str, company_data: CompanyCreate, current_user: User = Depends(get_current_user)):
    existing = await db.companies.find_one({"id": company_id, "user_id": current_user.id})
    if not existing:
        raise HTTPException(status_code=404, detail="Company not found")
    
    update_data = company_data.model_dump(exclude_unset=True)
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.companies.update_one(
        {"id": company_id},
        {"$set": update_data}
    )
    
    updated = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if isinstance(updated.get('created_at'), str):
        updated['created_at'] = datetime.fromisoformat(updated['created_at'])
    if isinstance(updated.get('updated_at'), str):
        updated['updated_at'] = datetime.fromisoformat(updated['updated_at'])
    
    return Company(**updated)

@api_router.delete("/companies/{company_id}")
async def delete_company(company_id: str, current_user: User = Depends(get_current_user)):
    result = await db.companies.delete_one({"id": company_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Company not found")
    return {"message": "Company deleted"}

# Application routes
@api_router.post("/applications", response_model=Application)
async def create_application(app_data: ApplicationCreate, current_user: User = Depends(get_current_user)):
    application = Application(
        user_id=current_user.id,
        **app_data.model_dump()
    )
    
    doc = application.model_dump()
    doc['applied_date'] = doc['applied_date'].isoformat()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    await db.applications.insert_one(doc)
    
    return application

@api_router.get("/applications", response_model=List[Application])
async def get_applications(current_user: User = Depends(get_current_user)):
    applications = await db.applications.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    
    for app in applications:
        if isinstance(app.get('applied_date'), str):
            app['applied_date'] = datetime.fromisoformat(app['applied_date'])
        if isinstance(app.get('created_at'), str):
            app['created_at'] = datetime.fromisoformat(app['created_at'])
        if isinstance(app.get('updated_at'), str):
            app['updated_at'] = datetime.fromisoformat(app['updated_at'])
    
    return applications

@api_router.get("/applications/{app_id}", response_model=Application)
async def get_application(app_id: str, current_user: User = Depends(get_current_user)):
    app = await db.applications.find_one({"id": app_id, "user_id": current_user.id}, {"_id": 0})
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    
    if isinstance(app.get('applied_date'), str):
        app['applied_date'] = datetime.fromisoformat(app['applied_date'])
    if isinstance(app.get('created_at'), str):
        app['created_at'] = datetime.fromisoformat(app['created_at'])
    if isinstance(app.get('updated_at'), str):
        app['updated_at'] = datetime.fromisoformat(app['updated_at'])
    
    return Application(**app)

@api_router.put("/applications/{app_id}", response_model=Application)
async def update_application(app_id: str, app_data: ApplicationUpdate, current_user: User = Depends(get_current_user)):
    existing = await db.applications.find_one({"id": app_id, "user_id": current_user.id})
    if not existing:
        raise HTTPException(status_code=404, detail="Application not found")
    
    update_data = app_data.model_dump(exclude_unset=True)
    if 'applied_date' in update_data and update_data['applied_date']:
        update_data['applied_date'] = update_data['applied_date'].isoformat()
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.applications.update_one(
        {"id": app_id},
        {"$set": update_data}
    )
    
    updated = await db.applications.find_one({"id": app_id}, {"_id": 0})
    if isinstance(updated.get('applied_date'), str):
        updated['applied_date'] = datetime.fromisoformat(updated['applied_date'])
    if isinstance(updated.get('created_at'), str):
        updated['created_at'] = datetime.fromisoformat(updated['created_at'])
    if isinstance(updated.get('updated_at'), str):
        updated['updated_at'] = datetime.fromisoformat(updated['updated_at'])
    
    return Application(**updated)

@api_router.delete("/applications/{app_id}")
async def delete_application(app_id: str, current_user: User = Depends(get_current_user)):
    result = await db.applications.delete_one({"id": app_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Application not found")
    return {"message": "Application deleted"}

# Interview routes
@api_router.post("/interviews", response_model=Interview)
async def create_interview(interview_data: InterviewCreate, current_user: User = Depends(get_current_user)):
    interview = Interview(
        user_id=current_user.id,
        **interview_data.model_dump()
    )
    
    doc = interview.model_dump()
    if doc.get('scheduled_date'):
        doc['scheduled_date'] = doc['scheduled_date'].isoformat()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    await db.interviews.insert_one(doc)
    
    return interview

@api_router.get("/interviews", response_model=List[Interview])
async def get_interviews(current_user: User = Depends(get_current_user)):
    interviews = await db.interviews.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    
    for interview in interviews:
        if isinstance(interview.get('scheduled_date'), str):
            interview['scheduled_date'] = datetime.fromisoformat(interview['scheduled_date'])
        if interview.get('scheduled_date') is None:
            interview['scheduled_date'] = None
        if isinstance(interview.get('created_at'), str):
            interview['created_at'] = datetime.fromisoformat(interview['created_at'])
        if isinstance(interview.get('updated_at'), str):
            interview['updated_at'] = datetime.fromisoformat(interview['updated_at'])
    
    return interviews

@api_router.get("/interviews/application/{app_id}", response_model=List[Interview])
async def get_interviews_by_application(app_id: str, current_user: User = Depends(get_current_user)):
    interviews = await db.interviews.find({"application_id": app_id, "user_id": current_user.id}, {"_id": 0}).to_list(1000)
    
    for interview in interviews:
        if isinstance(interview.get('scheduled_date'), str):
            interview['scheduled_date'] = datetime.fromisoformat(interview['scheduled_date'])
        if interview.get('scheduled_date') is None:
            interview['scheduled_date'] = None
        if isinstance(interview.get('created_at'), str):
            interview['created_at'] = datetime.fromisoformat(interview['created_at'])
        if isinstance(interview.get('updated_at'), str):
            interview['updated_at'] = datetime.fromisoformat(interview['updated_at'])
    
    return interviews

@api_router.put("/interviews/{interview_id}", response_model=Interview)
async def update_interview(interview_id: str, interview_data: InterviewUpdate, current_user: User = Depends(get_current_user)):
    existing = await db.interviews.find_one({"id": interview_id, "user_id": current_user.id})
    if not existing:
        raise HTTPException(status_code=404, detail="Interview not found")
    
    update_data = interview_data.model_dump(exclude_unset=True)
    if 'scheduled_date' in update_data and update_data['scheduled_date']:
        update_data['scheduled_date'] = update_data['scheduled_date'].isoformat()
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.interviews.update_one(
        {"id": interview_id},
        {"$set": update_data}
    )
    
    updated = await db.interviews.find_one({"id": interview_id}, {"_id": 0})
    if isinstance(updated.get('scheduled_date'), str):
        updated['scheduled_date'] = datetime.fromisoformat(updated['scheduled_date'])
    if updated.get('scheduled_date') is None:
        updated['scheduled_date'] = None
    if isinstance(updated.get('created_at'), str):
        updated['created_at'] = datetime.fromisoformat(updated['created_at'])
    if isinstance(updated.get('updated_at'), str):
        updated['updated_at'] = datetime.fromisoformat(updated['updated_at'])
    
    return Interview(**updated)

@api_router.delete("/interviews/{interview_id}")
async def delete_interview(interview_id: str, current_user: User = Depends(get_current_user)):
    result = await db.interviews.delete_one({"id": interview_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Interview not found")
    return {"message": "Interview deleted"}

# Resume routes
@api_router.post("/resumes/upload")
async def upload_resume(file: UploadFile = File(...), current_user: User = Depends(get_current_user)):
    if not file.filename.endswith(('.pdf', '.doc', '.docx')):
        raise HTTPException(status_code=400, detail="Only PDF and DOC files allowed")
    
    contents = await file.read()
    file_id = fs.put(contents, filename=file.filename, content_type=file.content_type)
    
    resume = Resume(
        user_id=current_user.id,
        filename=file.filename,
        file_id=str(file_id),
        file_size=len(contents),
        content_type=file.content_type
    )
    
    doc = resume.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.resumes.insert_one(doc)
    
    return resume

@api_router.get("/resumes", response_model=List[Resume])
async def get_resumes(current_user: User = Depends(get_current_user)):
    resumes = await db.resumes.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    
    for resume in resumes:
        if isinstance(resume.get('created_at'), str):
            resume['created_at'] = datetime.fromisoformat(resume['created_at'])
    
    return resumes

@api_router.get("/resumes/{resume_id}/download")
async def download_resume(resume_id: str, current_user: User = Depends(get_current_user)):
    resume = await db.resumes.find_one({"id": resume_id, "user_id": current_user.id}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    from bson import ObjectId
    file_data = fs.get(ObjectId(resume['file_id']))
    
    return StreamingResponse(
        io.BytesIO(file_data.read()),
        media_type=resume['content_type'],
        headers={"Content-Disposition": f"attachment; filename={resume['filename']}"}
    )

@api_router.delete("/resumes/{resume_id}")
async def delete_resume(resume_id: str, current_user: User = Depends(get_current_user)):
    resume = await db.resumes.find_one({"id": resume_id, "user_id": current_user.id}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    from bson import ObjectId
    fs.delete(ObjectId(resume['file_id']))
    
    await db.resumes.delete_one({"id": resume_id})
    return {"message": "Resume deleted"}

@api_router.put("/resumes/{resume_id}/set-primary")
async def set_primary_resume(resume_id: str, current_user: User = Depends(get_current_user)):
    resume = await db.resumes.find_one({"id": resume_id, "user_id": current_user.id})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    await db.resumes.update_many({"user_id": current_user.id}, {"$set": {"is_primary": False}})
    await db.resumes.update_one({"id": resume_id}, {"$set": {"is_primary": True}})
    
    return {"message": "Primary resume updated"}

# Analytics routes
@api_router.get("/analytics/dashboard")
async def get_dashboard_analytics(current_user: User = Depends(get_current_user)):
    applications = await db.applications.find({"user_id": current_user.id}, {"_id": 0}).to_list(10000)
    interviews = await db.interviews.find({"user_id": current_user.id}, {"_id": 0}).to_list(10000)
    companies = await db.companies.find({"user_id": current_user.id}, {"_id": 0}).to_list(10000)
    
    status_counts = {}
    for app in applications:
        status = app.get('status', 'unknown')
        status_counts[status] = status_counts.get(status, 0) + 1
    
    interview_status_counts = {}
    for interview in interviews:
        status = interview.get('status', 'unknown')
        interview_status_counts[status] = interview_status_counts.get(status, 0) + 1
    
    offers_count = status_counts.get('offered', 0)
    rejections_count = status_counts.get('rejected', 0)
    
    return {
        "total_applications": len(applications),
        "total_interviews": len(interviews),
        "total_companies": len(companies),
        "offers": offers_count,
        "rejections": rejections_count,
        "status_breakdown": status_counts,
        "interview_status_breakdown": interview_status_counts,
        "recent_applications": sorted(applications, key=lambda x: x.get('created_at', ''), reverse=True)[:5]
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
    sync_client.close()
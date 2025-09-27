from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
import hashlib

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
security = HTTPBearer()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = "hospital-shift-secret-key"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

# Create the main app
app = FastAPI(title="Hospital Shift Management API")
api_router = APIRouter(prefix="/api")

# Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    full_name: str
    role: str = "staff"  # "admin" or "staff"
    department: Optional[str] = None
    phone: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str = "staff"
    department: Optional[str] = None
    phone: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class Shift(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: Optional[str] = None
    department: str
    date: str  # YYYY-MM-DD format
    start_time: str  # HH:MM format
    end_time: str  # HH:MM format
    positions_needed: int = 1
    positions_filled: int = 0
    hourly_rate: Optional[float] = None
    requirements: Optional[str] = None
    created_by: str  # admin user id
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True

class ShiftCreate(BaseModel):
    title: str
    description: Optional[str] = None
    department: str
    date: str
    start_time: str
    end_time: str
    positions_needed: int = 1
    hourly_rate: Optional[float] = None
    requirements: Optional[str] = None

class ShiftAssignment(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    shift_id: str
    user_id: str
    assigned_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    status: str = "confirmed"  # "confirmed", "cancelled"

# Helper functions
def verify_password(plain_password, hashed_password):
    # Truncate password to 72 bytes if necessary for bcrypt
    password_bytes = plain_password.encode('utf-8')[:72]
    return pwd_context.verify(password_bytes.decode('utf-8'), hashed_password)

def get_password_hash(password):
    # Truncate password to 72 bytes if necessary for bcrypt
    password_bytes = password.encode('utf-8')[:72]
    return pwd_context.hash(password_bytes.decode('utf-8'))

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except jwt.PyJWTError:
        raise credentials_exception
    
    user = await db.users.find_one({"id": user_id})
    if user is None:
        raise credentials_exception
    return User(**user)

async def get_admin_user(current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    return current_user

# Auth endpoints
@api_router.post("/auth/register", response_model=User)
async def register(user_data: UserCreate, current_user: User = Depends(get_admin_user)):
    # Check if user already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Create new user
    hashed_password = get_password_hash(user_data.password)
    user_dict = user_data.dict(exclude={"password"})
    user = User(**user_dict)
    
    # Store user with hashed password
    user_doc = user.dict()
    user_doc["hashed_password"] = hashed_password
    await db.users.insert_one(user_doc)
    
    return user

@api_router.post("/auth/login", response_model=Token)
async def login(user_credentials: UserLogin):
    user = await db.users.find_one({"email": user_credentials.email})
    if not user or not verify_password(user_credentials.password, user.get("hashed_password")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user["id"]}, expires_delta=access_token_expires
    )
    
    user_obj = User(**user)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user_obj
    }

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# Shift endpoints
@api_router.post("/shifts", response_model=Shift)
async def create_shift(shift_data: ShiftCreate, current_user: User = Depends(get_admin_user)):
    shift = Shift(**shift_data.dict(), created_by=current_user.id)
    await db.shifts.insert_one(shift.dict())
    return shift

@api_router.get("/shifts/available", response_model=List[Shift])
async def get_available_shifts(current_user: User = Depends(get_current_user)):
    # Get shifts that are active and have available positions
    shifts = await db.shifts.find({
        "is_active": True,
        "$expr": {"$lt": ["$positions_filled", "$positions_needed"]}
    }).to_list(1000)
    return [Shift(**shift) for shift in shifts]

@api_router.get("/shifts/my-schedule", response_model=List[dict])
async def get_my_schedule(current_user: User = Depends(get_current_user)):
    # Get user's assigned shifts
    assignments = await db.shift_assignments.find({
        "user_id": current_user.id,
        "status": "confirmed"
    }).to_list(1000)
    
    # Get shift details for each assignment
    schedule = []
    for assignment in assignments:
        shift = await db.shifts.find_one({"id": assignment["shift_id"]})
        if shift:
            schedule.append({
                "assignment": ShiftAssignment(**assignment),
                "shift": Shift(**shift)
            })
    
    return schedule

@api_router.post("/shifts/{shift_id}/pickup")
async def pickup_shift(shift_id: str, current_user: User = Depends(get_current_user)):
    # Check if shift exists and is available
    shift = await db.shifts.find_one({"id": shift_id, "is_active": True})
    if not shift:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shift not found or not active"
        )
    
    if shift["positions_filled"] >= shift["positions_needed"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Shift is already full"
        )
    
    # Check if user already picked up this shift
    existing_assignment = await db.shift_assignments.find_one({
        "shift_id": shift_id,
        "user_id": current_user.id,
        "status": "confirmed"
    })
    if existing_assignment:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You have already picked up this shift"
        )
    
    # Create assignment
    assignment = ShiftAssignment(shift_id=shift_id, user_id=current_user.id)
    await db.shift_assignments.insert_one(assignment.dict())
    
    # Update shift positions_filled count
    await db.shifts.update_one(
        {"id": shift_id},
        {"$inc": {"positions_filled": 1}}
    )
    
    return {"message": "Shift picked up successfully"}

# Admin endpoints
@api_router.get("/admin/shifts", response_model=List[dict])
async def get_all_shifts_with_assignments(current_user: User = Depends(get_admin_user)):
    shifts = await db.shifts.find().to_list(1000)
    result = []
    
    for shift in shifts:
        assignments = await db.shift_assignments.find({
            "shift_id": shift["id"],
            "status": "confirmed"
        }).to_list(1000)
        
        # Get user details for each assignment
        assigned_staff = []
        for assignment in assignments:
            user = await db.users.find_one({"id": assignment["user_id"]})
            if user:
                assigned_staff.append({
                    "assignment": ShiftAssignment(**assignment),
                    "user": User(**user)
                })
        
        result.append({
            "shift": Shift(**shift),
            "assigned_staff": assigned_staff
        })
    
    return result

@api_router.get("/admin/staff", response_model=List[User])
async def get_all_staff(current_user: User = Depends(get_admin_user)):
    staff = await db.users.find({"role": "staff"}).to_list(1000)
    return [User(**user) for user in staff]

# Initialize admin user if not exists
@app.on_event("startup")
async def create_admin_user():
    admin = await db.users.find_one({"email": "admin@hospital.com"})
    if not admin:
        admin_user = User(
            email="admin@hospital.com",
            full_name="Hospital Administrator",
            role="admin",
            department="Administration"
        )
        admin_doc = admin_user.dict()
        admin_doc["hashed_password"] = get_password_hash("admin123")
        await db.users.insert_one(admin_doc)
        print("Admin user created: admin@hospital.com / admin123")

# Include router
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

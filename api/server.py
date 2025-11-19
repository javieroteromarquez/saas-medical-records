import os
import sqlite3
from pathlib import Path
from typing import List
from fastapi import FastAPI, Depends
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from fastapi_clerk_auth import ClerkConfig, ClerkHTTPBearer, HTTPAuthorizationCredentials
from openai import OpenAI
# Note: python-dotenv is not in requirements.txt, so this import would fail in production
# Environment variables should be set directly in the deployment environment (e.g., AWS App Runner)
# Removing dotenv dependency as it's not needed for production deployment

app = FastAPI()

# Add CORS middleware (allows frontend to call backend)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Clerk authentication setup
clerk_config = ClerkConfig(jwks_url=os.getenv("CLERK_JWKS_URL"))
clerk_guard = ClerkHTTPBearer(clerk_config)

class Visit(BaseModel):
    patient_name: str
    date_of_visit: str
    notes: str

# Medical Records Models
class ReportRelevance(BaseModel):
    report_id: int
    report_title: str
    is_relevant: bool
    reason: str

class PatientAnalysis(BaseModel):
    summary: str
    reports: List[ReportRelevance]

class AnalyzeRequest(BaseModel):
    patient_id: int
    query: str

# Database path
db_path = "medical_records.db"

# ============================================================================
# Database Helper Functions
# ============================================================================

def get_patient_data(patient_id: int):
    """Fetch all data for a patient from the database."""
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    # Get patient info
    patient = cursor.execute(
        "SELECT * FROM patients WHERE id = ?", 
        (patient_id,)
    ).fetchone()
    
    if not patient:
        conn.close()
        return None
    
    # Get tests
    tests = cursor.execute(
        "SELECT * FROM tests WHERE patient_id = ?",
        (patient_id,)
    ).fetchall()
    
    # Get reports
    reports = cursor.execute(
        "SELECT * FROM reports WHERE patient_id = ?",
        (patient_id,)
    ).fetchall()
    
    conn.close()
    
    return {
        'patient': dict(patient),
        'tests': [dict(test) for test in tests],
        'reports': [dict(report) for report in reports]
    }

def get_all_patients():
    """Get list of all patients for dropdown."""
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    patients = cursor.execute(
        "SELECT id, name, date_of_birth FROM patients ORDER BY name"
    ).fetchall()
    
    conn.close()
    
    return [{"id": p['id'], "name": p['name'], "date_of_birth": p['date_of_birth']} for p in patients]

system_prompt = """
You are provided with notes written by a doctor from a patient's visit.
Your job is to summarize the visit for the doctor and provide an email.
Reply with exactly three sections with the headings:
### Summary of visit for the doctor's records
### Next steps for the doctor
### Draft of email to patient in patient-friendly language
"""

def user_prompt_for(visit: Visit) -> str:
    return f"""Create the summary, next steps and draft email for:
Patient Name: {visit.patient_name}
Date of Visit: {visit.date_of_visit}
Notes:
{visit.notes}"""

@app.get("/health")
def health_check():
    """Health check endpoint for AWS App Runner"""
    return {"status": "healthy"}

# ============================================================================
# Medical Records Endpoints
# ============================================================================

@app.get("/api/medical-records/patients")
def get_patients(
    creds: HTTPAuthorizationCredentials = Depends(clerk_guard),
):
    """Get list of all patients."""
    user_id = creds.decoded["sub"]  # Available for tracking/auditing
    return {"patients": get_all_patients()}

@app.post("/api/medical-records/analyze")
def analyze_patient_records(
    request: AnalyzeRequest,
    creds: HTTPAuthorizationCredentials = Depends(clerk_guard),
):
    """Analyze patient data based on a query."""
    user_id = creds.decoded["sub"]  # Available for tracking/auditing
    
    # Fetch patient data
    data = get_patient_data(request.patient_id)
    if not data:
        return {"error": "Patient not found"}
    
    # Format patient data for LLM
    patient_info = f"""
Patient: {data['patient']['name']}
Date of Birth: {data['patient']['date_of_birth']}

TESTS:
"""
    for i, test in enumerate(data['tests']):
        abnormal = "ABNORMAL" if test['is_abnormal'] else "Normal"
        patient_info += f"{i+1}. {test['test_name']} ({test['test_date']}) - {abnormal}\n"
        patient_info += f"   Result: {test['result']}\n"
    
    patient_info += "\nREPORTS:\n"
    for report in data['reports']:
        patient_info += f"\nReport ID {report['id']}: {report['title']} ({report['report_date']})\n"
        if report['test_ids']:
            patient_info += f"References tests: {report['test_ids']}\n"
        patient_info += f"Content: {report['content']}\n"
    
    # Create prompt for LLM
    prompt = f"""You are a medical assistant helping doctors review patient records.

QUERY: {request.query}

{patient_info}

Analyze this patient's data and determine:
1. A summary addressing the query
2. Which reports are relevant to the query and why

Be specific and concise."""
    
    # Initialize Google AI client
    client = OpenAI()
    
    # Call LLM with structured output
    response = client.beta.chat.completions.parse(
        model="gpt-4.1-mini",
        messages=[
            {"role": "system", "content": "You are a medical assistant analyzing patient records."},
            {"role": "user", "content": prompt}
        ],
        response_format=PatientAnalysis,
    )
    
    analysis = response.choices[0].message.parsed
    
    # Create relevance lookup
    relevance_map = {r.report_id: (r.is_relevant, r.reason) for r in analysis.reports}
    
    # Build table with all reports
    table_data = []
    for report in data['reports']:
        # Get test information for this report
        test_info = ""
        if report['test_ids']:
            test_ids_list = [int(tid) for tid in report['test_ids'].split(',')]
            test_details = []
            for test in data['tests']:
                if test['id'] in test_ids_list:
                    abnormal = "⚠️" if test['is_abnormal'] else "✓"
                    test_details.append(f"{abnormal} {test['test_name']}: {test['result']}")
            test_info = "; ".join(test_details)
        
        # Get relevance info
        is_relevant, reason = relevance_map.get(report['id'], (False, "Not analyzed"))
        
        table_data.append({
            "report_id": report['id'],
            "date": report['report_date'],
            "title": report['title'],
            "content": report['content'],
            "referenced_tests": test_info if test_info else "None",
            "is_relevant": is_relevant,
            "reason": reason
        })
    
    return {
        "summary": analysis.summary,
        "reports": table_data
    }

# Serve static files (our Next.js export) - MUST BE LAST!
static_path = Path("static")
if static_path.exists():
    # Serve index.html for the root path
    @app.get("/")
    async def serve_root():
        return FileResponse(static_path / "index.html")
    
    # Mount static files for all other routes
    app.mount("/", StaticFiles(directory="static", html=True), name="static")
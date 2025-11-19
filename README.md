# Medical Database Q&A Application

This project is adapted from [Ed Donner's production course](https://www.udemy.com/course/generative-and-agentic-ai-in-production) ([GitHub repository](https://github.com/ed-donner/production)) and customized for a medical database use case. The application allows users to ask questions about medical data and receive AI-generated summaries and insights.

## Overview

A full-stack SaaS application built with Next.js that provides an intelligent interface for querying medical databases. The main application features an AI-powered Medical Records Assistant that helps healthcare professionals analyze patient records, identify relevant reports, and quickly find key information using natural language queries.

## Tech Stack

### Frontend
- **Next.js 15.5.6** - React framework with Pages Router
- **React 19.1.0** - UI library
- **TypeScript 5** - Type-safe development
- **Tailwind CSS 4** - Utility-first styling with typography plugin
- **Clerk 6.35.1** - Authentication and user management with subscription-based access control
- **React Markdown 10.1.0** - Markdown rendering with GFM support

### Backend
- **FastAPI** - Python web framework
- **SQLite** - Embedded database for medical records
- **OpenAI API** - AI-powered responses (GPT models)
- **Uvicorn** - ASGI server
- **Clerk Auth** - Backend authentication via JWT tokens
- **Python-dotenv** - Environment variable management

### Deployment
- **Docker** - Multi-stage containerization
- **AWS App Runner** - Production deployment target (health checks included)

## Features

### Medical Records Assistant (Main Application)
- 🔐 **Secure authentication** with Clerk (subscription-protected)
- 💬 **Natural language queries** - Ask questions about patient records in plain English
- 🏥 **SQLite medical database** - Patient information, test results, and medical reports
- 📊 **AI-powered relevance analysis** - Automatically identifies which reports are relevant to your query
- 🎯 **Comprehensive summaries** - AI-generated insights addressing specific medical queries
- 📋 **Structured data display** - Interactive table showing all reports with relevance scoring
- ⚠️ **Test result indicators** - Visual markers for abnormal test results
- 🎨 **Modern, responsive UI** - Built with Tailwind CSS, supports dark mode

### Consultation Summary (Optional Feature)
- 📝 Doctor visit note summarization
- ✉️ Patient email draft generation
- 📋 Next steps recommendations
- ⚡ Real-time streaming responses

## Project Structure

```
saas/
├── api/
│   └── server.py          # Full FastAPI server with medical records
├── pages/
│   ├── _app.tsx           # Clerk provider setup
│   ├── _document.tsx      # HTML document structure
│   ├── index.tsx          # Landing page
│   └── product.tsx        # Medical Records Assistant (subscription-protected)
├── styles/
│   └── globals.css        # Global styles with Tailwind
├── public/               # Static assets
├── medical_records.db    # SQLite database with sample patient data
├── Dockerfile            # Multi-stage build (Node.js + Python)
├── .dockerignore         # Docker build exclusions
├── next.config.ts        # Next.js static export configuration
├── package.json          # Frontend dependencies
├── requirements.txt      # Python dependencies
└── tsconfig.json         # TypeScript configuration
```

## Database Schema

The SQLite database (`medical_records.db`) contains three tables:

- **patients** - Patient demographics (id, name, date_of_birth)
- **tests** - Medical test results (id, patient_id, test_name, test_date, result, is_abnormal)
- **reports** - Medical reports (id, patient_id, title, report_date, content, test_ids)

## API Endpoints

### Medical Records
- `GET /api/medical-records/patients` - List all patients
- `POST /api/medical-records/analyze` - Analyze patient records with AI
  - Request: `{ patient_id: number, query: string }`
  - Response: `{ summary: string, reports: Report[] }`

### Health Check
- `GET /health` - Health check endpoint for AWS App Runner

All endpoints require Clerk JWT authentication via `Authorization: Bearer <token>` header.

## Getting Started

### Prerequisites

- **Node.js 20+** and npm/yarn/pnpm
- **Python 3.8+** (Python 3.12 recommended)
- **OpenAI API key** - For GPT models
- **Google AI API key** - For Gemini models with structured output
- **Clerk account** - For authentication
  - Publishable Key (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`)
  - JWKS URL (`CLERK_JWKS_URL`)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd saas
   ```

2. **Install frontend dependencies**
   ```bash
   npm install
   ```

3. **Install backend dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up environment variables**

   Create a `.env.local` file in the root directory:
   ```env
   # Clerk Authentication
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
   CLERK_SECRET_KEY=sk_test_...
   CLERK_JWKS_URL=https://your-app.clerk.accounts.dev/.well-known/jwks.json

   # AI APIs
   OPENAI_API_KEY=sk-...
   GOOGLE_API_KEY=...
   ```

5. **Verify database exists**
   ```bash
   # The medical_records.db file should already exist
   # If not, you'll need to create it with sample data
   ls -la medical_records.db
   ```

### Docker Deployment

Build and run the containerized application:

```bash
# Build the image
  docker build \
  --platform linux/amd64 \
  --build-arg NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY" \
  -t medical-app .

# Run the container
docker run -p 8000:8000 \
  -e CLERK_JWKS_URL=$CLERK_JWKS_URL" \
  -e OPENAI_API_KEY=$OPENAI_API_KEY" \
  medical-app
```

Access the application at `http://localhost:8000`

The Docker image:
- Uses multi-stage build (Node.js for frontend, Python for runtime)
- Exports Next.js static files to `static/` directory
- Serves everything through FastAPI on port 8000
- Includes health check endpoint for AWS App Runner
- Bundles the SQLite database

## Usage

### Medical Records Assistant

1. Sign in with Clerk authentication
2. Navigate to the product page (requires premium subscription)
3. Select a patient from the dropdown
4. Enter your query in natural language:
   - "cardiac issues"
   - "abnormal blood work"
   - "recent chest pain concerns"
   - "patient's diabetes management"
5. Click "Analyze Records"
6. Review the AI-generated summary and relevance analysis table

The application will:
- Analyze all patient records (tests + reports)
- Generate a summary addressing your specific query
- Identify which reports are relevant (with reasoning)
- Highlight abnormal test results
- Display all information in an organized table format

### Access Control

The Medical Records Assistant is protected by Clerk's subscription system:
- Users must be signed in
- Requires `premium_subscription` plan
- Non-subscribed users see a fallback page


## Development Notes

- **Static Export**: Next.js is configured for static export (`output: 'export'`)
- **Image Optimization**: Disabled (`unoptimized: true`) for static export compatibility
- **API Proxying**: In development, you may need to configure Next.js rewrites or use absolute URLs
- **Database**: SQLite database is included in the Docker image (read-only in production)
- **Streaming**: The consultation endpoint uses Server-Sent Events (SSE) for real-time responses
- **Type Safety**: Full TypeScript support across frontend components

## Environment Variables

### Frontend (`.env.local`)
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` - Clerk public key (client-side)
- `CLERK_SECRET_KEY` - Clerk secret key (server-side, if using API routes)

### Backend (`.env` or environment)
- `CLERK_JWKS_URL` - Clerk JWKS endpoint for JWT verification
- `OPENAI_API_KEY` - OpenAI API key for GPT models

## Security Considerations

- ✅ JWT authentication on all API endpoints
- ✅ Subscription-based access control
- ✅ No sensitive data in client-side code
- ✅ Environment variables for secrets
- ✅ CORS middleware configured
- ✅ Health checks for monitoring
- ⚠️ Database is read-only in production (bundled in container)


## License

This project is part of a production engineering course and is intended for educational purposes.

## Credits

Adapted from Ed Donner's production course with customizations for medical use cases.

# OPERATION ZERO — Multi-Agent AI Fraud Investigation & Prevention Platform

**OPERATION ZERO** is an AI-powered multi-agent fraud investigation platform built for the **Fraud Shield: Fighting AI-Powered Scams** challenge. It transforms scattered suspicious evidence—WhatsApp messages, SMS alerts, screenshots, URLs, and call transcripts—into an explainable, evidence-backed fraud investigation and an actionable victim-protection plan.

## Problem Statement

Modern scams in India (such as Digital Arrest video calls, fake CBI/Customs/ED threats, bank KYC/OTP phishing, and advance-fee job networks) combine psychological coercion with forged authority. Victims under panic cannot connect scattered clues or verify claims on their own. Single-prompt detectors only return a generic label; victims and responders need structured evidence extraction, claim verification, entity mapping, and clear next steps.

## Architecture & Multi-Agent Workflow

```mermaid
flowchart LR
    UI["React + Vite + Tailwind UI"] -->|SSE / POST /api/investigate/stream| API["Express API + Helmet + Rate Limit"]
    API --> ORCH["Master Orchestrator"]
    ORCH -->|Stage 1| A1["Agent 01: Evidence Intelligence"]
    A1 -->|Entities & Claims| ORCH
    ORCH -->|Stage 2 Parallel| A2["Agent 02: Social Engineering"]
    ORCH -->|Stage 2 Parallel| A3["Agent 03: Relationship Graph"]
    ORCH -->|Stage 2 Parallel| A4["Agent 04: Verification"]
    A2 & A3 & A4 --> ORCH
    ORCH -->|Stage 3| A5["Agent 05: Intervention"]
    A5 --> DEBATE["Debate & Evidence Resolution"]
    DEBATE -->|Consolidated Report + PDF| UI
```

1. **Agent 01 — Evidence Intelligence** (`server/agents/evidenceAgent.ts`): Extracts names, phone numbers, URLs, emails, monetary amounts, claimed organisations, suspicious instructions, and threats (including Gemini Vision OCR for screenshots).
2. **Agent 02 — Social Engineering Intelligence** (`server/agents/socialEngineeringAgent.ts`): Detects fear tactics, artificial urgency, authority impersonation, emotional manipulation, secrecy, isolation, financial coercion, and OTP/credential harvesting.
3. **Agent 03 — Relationship Intelligence** (`server/agents/relationshipAgent.ts`): Builds an interactive React Flow knowledge graph distinguishing `extracted` vs `verified` relationships without fabricating external links.
4. **Agent 04 — Verification Intelligence** (`server/agents/verificationAgent.ts`): Evaluates claims using three statuses (`Supported by evidence`, `Contradicted by evidence`, `Unverified`) without pretending to query government or bank databases.
5. **Agent 05 — Intervention Intelligence** (`server/agents/interventionAgent.ts`): Generates immediate safety steps, what to say, banking protection steps, a family alert, a structured incident report, and Indian reporting links (`1930` when money was transferred, `https://cybercrime.gov.in/`, and `https://sancharsaathi.gov.in/sfc/` Chakshu when no loss occurred).
6. **Master Orchestrator & Agent Debate** (`server/orchestrator.ts`): Streams real-time agent statuses (`Waiting` → `Analysing` → `Completed` / `Needs review`), surfaces disagreements between agents, and resolves contradictions using submitted evidence rather than majority voting.

## Technology Stack

- **Frontend**: React 19, Vite 6, TypeScript, Tailwind CSS v4, React Flow (`@xyflow/react`), Recharts, Lucide Icons, jsPDF
- **Backend**: Node.js 20+, Express, Helmet, `express-rate-limit`, `@google/genai` (`gemini-2.5-flash`)
- **Storage**: Browser `localStorage` for case history (with delete-case support)
- **Testing**: Vitest & Supertest

## Setup Instructions

```bash
git clone <your-repo-url>
cd operation-zero
npm install
cp .env.example .env
# Add your GEMINI_API_KEY in .env (optional: deterministic demo engine runs if omitted)
```

### Run Locally (Development)
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001`

### Run Production Build Locally
```bash
npm run build
npm start
```
Open `http://localhost:3001`.

### Run Tests & Typecheck
```bash
npm run typecheck
npm test
```

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional (Recommended) | Server-side Google Gemini API key. Never exposed to the browser. If omitted, OPERATION ZERO runs its deterministic multi-agent demo engine. |
| `PORT` | Optional | Backend server port (defaults to `3001`). |

## Limitations

- **No External Law-Enforcement / Bank Database Access**: Agent 04 evaluates claims strictly against submitted evidence and standard Indian fraud patterns; it never queries external government or banking APIs.
- **Simulated Cases**: The three preloaded demonstration cases (`CASE 001`–`003`) use simulated intelligence and are clearly labeled as such.
- **Deterministic Fallback**: When `GEMINI_API_KEY` is not configured, screenshot OCR relies on deterministic metadata/text fallback rather than Gemini Vision.

## Live Demo & Health Check

- **Live Demo**: Deploy via the Cloud Run command below and paste your resulting `https://operation-zero-*.a.run.app` URL here.
- **Health Check**: `GET /api/health` returns `{"status":"ok","gemini":true|false,...}` to verify backend and Gemini API key readiness.

## Deployment Instructions (Google Cloud Run)

Deploy both the Vite React frontend and Express backend together as a single containerized service:

```bash
gcloud run deploy operation-zero \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY=<key>
```

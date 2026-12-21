# UniPilot

UniPilot is a student workspace for managing classes, attendance, study material, career evidence and resumes. The React application calls a FastAPI service through a shared `/api` route. PostgreSQL stores account data in a hosted deployment. Local development can use SQLite.

## Contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Run locally](#run-locally)
- [Environment settings](#environment-settings)
- [Deploy on Vercel](#deploy-on-vercel)
- [Data and service dependencies](#data-and-service-dependencies)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Request and button workflows](WORKFLOW.md)

## Features

### Academic workspace

| Feature | What you can do |
| --- | --- |
| Dashboard | Review today's classes, attendance risk, open tasks and quiz results. Open the Quick Action Hub or ask the academic assistant. |
| Timetable | Add class slots or import rows from a CSV or text file. View the weekly schedule and coursework. |
| Attendance | Select a subject, record attendance, enter bulk attendance and explore the target percentage calculator. |
| Smart Planner | Add, edit, complete and delete tasks. Switch between calendar and list views. Generate dated study blocks from topics and a number of days or date range. |
| Exam Panic Mode | Build a temporary sprint from saved notes, flashcards and missed quiz questions. Restore the previous plan when finished. |
| Notes | Upload PDF, DOCX, PPTX, TXT, PNG or JPEG material. Generate summaries, flashcards and practice quizzes. Review quiz results and misses. |
| Academic assistant | Ask questions in chat from the dashboard or chat page. Responses depend on the configured AI service. |

### LearnRevision

Open **LearnRevision** from the sidebar or visit `/learn`.

| Area | What you can do |
| --- | --- |
| Command Hub | Open learning or revision mode and see counts of topics, learning checks and exam answers. |
| Document Library | Upload, search, preview and remove study documents. Create a learning outline from extracted text. |
| Learning Space | Browse generated subjects, modules and topics. Open a topic in ProofLoop and view source page references when available. |
| ProofLoop | Read steps, generate seven learning layers, explain a topic back, open a quick quiz or practice a written exam answer. View feedback and model answers when generated. |
| Study Studio | Generate summaries, flashcards and quizzes for a topic. Review missed questions and allocate study minutes across a revision schedule. Add sessions to Smart Planner. |
| Knowledge Graph | Select topics on a map, add topics and links, or add related terms from generated learning layers. |
| AI Tutor | Work through guided checks with feedback and progress tracking, ask follow-up questions and search for topic videos. |
| Diagram Practice | Draw and label a diagram, use guided label suggestions and request feedback on the drawing. |
| Learning Evidence | Review recorded learning checks and their scores. |
| Exam Performance | Review written answers and timed mock exam results. Start a timed mock from the exam view. |

LearnRevision saves workspace data to the account database and keeps a browser copy. AI generation, grading and diagram evaluation depend on the provider returning usable results. Diagram evaluation and scanned document transcription require a model that accepts images. Video search requires a YouTube API key. These workflows do not reproduce every screen of the separate ACE application exactly.

### Career and profile

| Feature | What you can do |
| --- | --- |
| Activity Feed | Filter and expand projects, courses, internships, hackathons and responsibilities. Add entries manually or import them. |
| GitHub import | Enter a username or public repository URL, select repositories and add them as projects. Imported links appear in the resume. |
| Certificate import | Review the draft created from the filename and add a course entry to the feed. The current screen does not extract certificate contents. |
| Resume Builder | Choose sections, review project and experience bullets, request rewrites and print the resume to PDF. The PDF uses the profile photo when available. |
| Portfolio | Preview profile sections, change their order and visibility, and print the preview. The publish control currently updates the preview state; it does not host a public site. |
| Career suggestions | Request recommendations using profile and activity information. Add suggested goals to the feed. |
| Skill Gap Radar | Compare study and profile evidence with a sample of recent job listings. Review coverage and add suggested projects to the planner. |
| Opportunities | Browse course and hackathon sources when available. Listing availability depends on the external source. |
| Profile and settings | Edit academic details, skills, links and photo. Select a displayed subscription plan and export a profile PDF. Payment collection and automatic renewal are not implemented. |
| Reminders | Add or remove reminders and change the displayed notification and sound preferences. |

## Technology stack

| Layer | Technology |
| --- | --- |
| Interface | React 19, React Router 7, Vite 8, Tailwind CSS, Lucide React, Framer Motion |
| API | Python 3.12, FastAPI, Uvicorn, Pydantic |
| Data | SQLAlchemy asyncio, asyncpg, PostgreSQL or Neon, SQLite with aiosqlite for local use |
| Documents | pypdf, PyMuPDF for scanned PDF rendering, Python document parsing |
| AI | Gemini first, with OpenRouter as the fallback for generated study content, feedback and career suggestions |
| External data | GitHub public repositories, Jobicy listing sample, configured Brabble and course sources, YouTube search |
| Export | Browser print dialog for resume and portfolio PDFs |
| Hosting | Vercel frontend and Python Function, optional Neon PostgreSQL |

## Run locally

Install Node.js compatible with Vite 8, npm and Python 3.12. Run commands from the repository root.

### 1. Install dependencies

```powershell
npm install
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
```

On macOS or Linux, use `python3.12 -m venv .venv` and `.venv/bin/python -m pip install -r backend/requirements.txt`.

### 2. Configure application services

Copy [the example settings](.env.example) to a local `.env` if you do not already have one. Keep your existing settings when updating the file. See [Environment settings](#environment-settings) for optional provider values.

### 3. Start the API

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

On macOS or Linux, use `.venv/bin/python` in place of the Windows Python path. The API health endpoint is [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health) and the API documentation is [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 4. Start the frontend

In a second terminal:

```powershell
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` to the local API on port 8000.

### 5. Build

```powershell
npm run build
```

`npm run preview` serves the built frontend. API requests still need a running backend.

## Environment settings

These settings describe application services. Existing values in your local `.env` are preserved.

| Variable | Status and purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL for hosted data. Local development defaults to SQLite when no database URL is supplied. |
| `POSTGRES_URL` | Optional alternative used when `DATABASE_URL` is empty. |
| `GEMINI_API_KEY` | Primary AI provider for generated content, feedback and image tasks. |
| `GEMINI_MODEL` | Gemini model name. The default is `gemini-2.5-flash`. |
| `OPENROUTER_API_KEY` | Backup AI provider when Gemini fails or returns unusable structured output. Either provider can be used alone. |
| `BRABBLE_API_KEY` | Enables the configured live hackathon source. |
| `YOUTUBE_API_KEY` | Enables topic video search. A blank value leaves the search integration unavailable. |
| `PROJECT_NAME` | API display name. The example contains the current default. |
| `VERSION` | API version display. The example contains the current default. |
| `API_V1_STR` | API prefix. The current frontend expects `/api`. |

The Neon CLI may also write branch metadata such as `NEON_BRANCH` and `NEON_BRANCH_ID`. The application uses the database URL for its runtime connection. Existing Firebase variables are not read by the current FastAPI configuration.

For deployment, configure the application settings in the hosting project and redeploy after changes. Provider credentials belong in the backend environment.

## Deploy on Vercel

1. Import the repository root into Vercel.
2. Use `npm run build` for the frontend build and `dist` for the output directory.
3. Configure the production PostgreSQL connection and any provider settings used by your deployment.
4. Deploy. The repository routes API requests to [api/index.py](api/index.py) and frontend routes to the Vite output.
5. Open `/api/health` on the deployed domain. Confirm the response identifies PostgreSQL, then open the app and check account persistence.

See [VERCEL_DEPLOY.md](VERCEL_DEPLOY.md) for the project deployment checklist.

## Data and service dependencies

- Account, attendance, activity and LearnRevision workspace records use the backend database. The LearnRevision workspace also keeps a browser copy.
- Timetable, Smart Planner, some notes and quiz state use browser storage. Their synchronization depends on the feature.
- AI requests can include the selected topic, source text or the submitted answer. Gemini is tried first. If it fails, the backend can send the same request to OpenRouter. Diagram checks and scanned document transcription require an image capable model.
- Scanned PDFs are limited to 12 pages per transcription request. Extracted text is capped at 50,000 characters.
- Career coverage is an estimate from a listing sample and the evidence supplied. It does not measure the number of workers with a skill.
- GitHub imports use public repository data. Video search requires YouTube availability. External listings can change or be unavailable.

## Project structure

```text
api/                       Vercel entry point
backend/app/core/          Application settings and database setup
backend/app/models/        Database models
backend/app/routers/       FastAPI routes
backend/app/services/      AI, import and data services
backend/requirements.txt   Python dependencies for local development
src/components/            Shared UI and career widgets
src/context/               Shared app and theme state
src/layouts/               Workspace layout
src/pages/                 Route screens
src/services/api.js        Frontend API client
src/utils/                 PDF and other helpers
public/                    Static assets
WORKFLOW.md                Linked request and button maps
neon.ts                    Neon project configuration
vercel.json                Hosting routes
```

## Troubleshooting

| Symptom | Where to check |
| --- | --- |
| Frontend loads without API data | Confirm the API is running on port 8000 and open `/api/health`. |
| Hosted data does not persist | Check the database connection used by the deployment and the health response. |
| AI content is unavailable | Check Gemini and OpenRouter availability. Both providers can return errors or rate limits. Some models do not accept images. |
| Video search is unavailable | Confirm the backend has a YouTube API key and the provider is responding. |
| Scanned document import fails | Check image model availability. Split scanned PDFs into files of at most 12 pages. |
| Browser cannot open PDF preview | Allow the print window and select Save as PDF in the print dialog. |
| No live opportunities | Check the corresponding provider and refresh the listing. |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite |
| `npm run build` | Build the frontend |
| `npm run preview` | Preview the built frontend |
| `npm run lint` | Run Oxlint |

For button handlers, API calls, storage and return paths, use [WORKFLOW.md](WORKFLOW.md).

# UniPilot workflow map

This guide follows a user action from the screen to its handler, API or browser storage, and back to the UI. Start at any link below. The Mermaid diagrams render on GitHub and in Mermaid compatible Markdown viewers. Follow the linked source files for the implementation.

## Navigation

- [Application and request routing](#application-and-request-routing)
- [Dashboard and quick actions](#dashboard-and-quick-actions)
- [Timetable and attendance](#timetable-and-attendance)
- [Smart Planner and exam sprint](#smart-planner-and-exam-sprint)
- [Notes and academic chat](#notes-and-academic-chat)
- [LearnRevision](#learnrevision)
- [Activity feed and imports](#activity-feed-and-imports)
- [Resume and portfolio](#resume-and-portfolio)
- [Career recommendations and opportunities](#career-recommendations-and-opportunities)
- [Profile, reminders and preferences](#profile-reminders-and-preferences)
- [Onboarding and administration](#onboarding-and-administration)
- [Storage and external calls](#storage-and-external-calls)
- [API route index](#api-route-index)

## Expand a request trace

<details>
<summary>Upload a document and create a learning outline</summary>

1. Choose **Document Library** in [LearnRevision](src/pages/LearningWorkspace.jsx).
2. Upload a document. The screen calls `POST /api/copilot/notes/extract`.
3. The API returns text and available page references. The screen adds the document to the library.
4. Choose **Create learning outline**. The screen calls `POST /api/copilot/notes/learning-outline`.
5. The returned modules and topics appear in **Learning Space**. Workspace changes are sent to `PUT /api/copilot/learning/workspace`.
6. Open a topic to enter ProofLoop.

</details>

<details>
<summary>Import a GitHub project and export it in a resume</summary>

1. Open [Import Data](src/pages/ImportData.jsx) and enter a public repository URL or username.
2. Fetch repositories through `POST /api/import/github`.
3. Select a repository and add it as a project. The client sends `POST /api/activities` with the repository URL.
4. Open [Resume Builder](src/pages/ResumeBuilder.jsx). The Projects section reads project activities.
5. Export opens the [print helper](src/utils/resumePdf.js). Choose Save as PDF in the browser dialog.

</details>

<details>
<summary>Build a dated study plan</summary>

1. Open [Smart Planner](src/pages/Planner.jsx) and enter topics.
2. Choose a start date and either a duration or end date.
3. Add to calendar. The browser creates dated study and review blocks and saves the plan locally.
4. Move between weeks or months, or switch to list view. Edit or complete a block from the displayed plan.

</details>

<details>
<summary>Evaluate a diagram</summary>

1. Open **Diagram Practice** in [LearnRevision](src/pages/LearningWorkspace.jsx) and choose a topic.
2. Draw on the canvas and place labels.
3. Choose **Evaluate diagram**. The browser sends a PNG and topic text to `POST /api/copilot/notes/diagram-check`.
4. The backend requests image evaluation from the configured AI provider.
5. The screen displays feedback and records the score in Learning Evidence. If the provider cannot evaluate images, the screen shows an error.

</details>

## Application and request routing

```mermaid
flowchart LR
  User["Student"] --> UI["React screen"]
  UI --> Handler["Button or form handler"]
  Handler --> Local["Context or browser storage"]
  Handler --> Client["src/services/api.js"]
  Client --> Proxy["Vite proxy or Vercel route"]
  Proxy --> API["FastAPI router"]
  API --> DB[("SQLite or PostgreSQL")]
  API --> Provider["External service when requested"]
  DB --> API
  Provider --> API
  API --> Client
  Client --> UI
  Local --> UI
```

[App routes](src/App.jsx) select the screen. [Main layout](src/layouts/MainLayout.jsx) supplies the workspace shell. [App context](src/context/AppContext.jsx) holds shared state. [API client](src/services/api.js) builds requests with the same origin prefix. [Vite configuration](vite.config.js) forwards local API requests. [Vercel configuration](vercel.json) routes hosted requests.

| Screen | Entry | Destination |
| --- | --- | --- |
| Landing | Open the site | `/` |
| Account | Sign in or register | `/auth`, then workspace or onboarding |
| Onboarding | Complete academic setup | `/onboarding`, then dashboard |
| Workspace | Choose a sidebar or quick action | A route in [App.jsx](src/App.jsx) |

## Dashboard and quick actions

```mermaid
flowchart TD
  Dashboard["Dashboard"] --> Context["Read classes, tasks and attendance from app state"]
  Dashboard --> Hub["Open Quick Action Hub"]
  Hub --> Schedule["Import or add timetable"]
  Hub --> Feed["Add or import activity"]
  Hub --> Attendance["Open attendance"]
  Hub --> Reminder["Open reminders"]
  Dashboard --> Chat["Submit question"]
  Chat --> ChatPage["Chat screen"]
  ChatPage --> AI["POST /api/copilot/chat"]
  AI --> ChatPage
```

[Dashboard](src/pages/Dashboard.jsx) displays the current schedule, open coursework, attendance alerts, career profile and quiz results. [Quick Action Hub](src/components/QuickAddModal.jsx) closes the modal and navigates to the selected screen.

| Action | Handler and result |
| --- | --- |
| Full Timetable | Navigate to `/timetable`. |
| View all tasks | Open coursework in the timetable screen. |
| Attendance alerts or risk | Navigate to `/attendance`. |
| Ask UniPilot | Pass the question to `/chat`, which requests a response from the backend. |
| Quick Action Hub | Choose an achievement, import, task, attendance, reminder or schedule destination. |
| Resume or portfolio | Open the corresponding builder using current profile and activity state. |

## Timetable and attendance

```mermaid
sequenceDiagram
  actor Student
  participant TT as Timetable
  participant Store as Browser storage
  participant Att as Attendance screen
  participant API as FastAPI
  participant DB as Database
  Student->>TT: Add class or import rows
  TT->>Store: Save weekly schedule
  TT-->>Student: Render updated slots
  Student->>Att: Mark attendance or enter bulk update
  Att->>API: POST attendance update
  API->>DB: Update subject totals
  DB-->>API: Updated subject
  API-->>Att: Updated totals
  Att-->>Student: Refresh percentage and risk
```

[Timetable](src/pages/Timetable.jsx) accepts one row per class in the order weekday, course, time, optional code, optional room. File import reads CSV or text in the browser. The schedule is stored locally. The screen also shows coursework and the Skill Gap Radar.

[Attendance](src/pages/Attendance.jsx) selects a subject and calls the attendance API through [the client](src/services/api.js). [Attendance routes](backend/app/routers/attendance.py) handle stored subject totals.

| Action | Request or state |
| --- | --- |
| Add class | Update the timetable in app context and local storage. |
| Import schedule | Parse the rows, validate required fields, then save the schedule locally. |
| Mark present or absent | `POST /api/attendance/{subject_id}/log` |
| Bulk mark | `POST /api/attendance/bulk` |
| Change target percentage | `POST /api/attendance/calculate-whatif` |
| Add or remove a subject | `POST /api/attendance` or `DELETE /api/attendance/{subject_id}` |

## Smart Planner and exam sprint

```mermaid
flowchart TD
  Topics["Enter topics and date range"] --> Allocate["Distribute study and review blocks"]
  Allocate --> Plan["Update planner state"]
  Plan --> Store["Browser study plan"]
  Plan --> Calendar["Week or month calendar"]
  Plan --> List["List view"]
  Notes["Saved notes and flashcards"] --> Sprint["Build exam sprint"]
  Misses["Quiz misses"] --> Sprint
  Sprint --> Temporary["Temporary sprint"]
  Temporary --> Restore["Restore saved plan"]
  Restore --> Plan
```

[Smart Planner](src/pages/Planner.jsx) uses dated blocks and stores the plan in the browser. It also receives review sessions and career projects from other screens.

| Action | Result |
| --- | --- |
| Create study plan | Enter topics, choose a start date and days or an end date, then add sessions to the calendar. |
| Add task | Open the task form and save a date, title, subject and optional details. |
| Edit or delete | Open the task editor. Save changes or remove the task. |
| Complete task | Toggle the completion flag in the calendar or list. |
| Change calendar range | Previous and next move the selected week or month. |
| Build exam sprint | Read saved note text, flashcards and quiz misses. Save the previous plan and show focused blocks. |
| Restore saved plan | Return to the plan saved before the sprint. |

## Notes and academic chat

```mermaid
sequenceDiagram
  actor Student
  participant Notes as Notes screen
  participant API as FastAPI
  participant AI as Gemini then OpenRouter
  participant Local as Browser storage
  Student->>Notes: Upload document
  Notes->>API: POST /api/copilot/notes/extract
  API-->>Notes: Extracted text and page information
  Notes->>Local: Store document text
  Student->>Notes: Generate summary, cards or quiz
  Notes->>API: POST selected notes operation
  API->>AI: Request study material
  AI-->>API: Generated content
  API-->>Notes: Result or error
  Notes->>Local: Save cards or quiz results when applicable
```

[Notes](src/pages/NotesSolver.jsx) accepts documents and images. Plain text and document extraction run in the backend. Scanned pages and images use an image capable model. The Notes screen has local fallback content for some generation failures.

| Action | Endpoint or result |
| --- | --- |
| Upload | `POST /api/copilot/notes/extract` |
| Summary | `POST /api/copilot/notes/summarize` |
| Flashcards | `POST /api/copilot/notes/flashcards` |
| Quiz | `POST /api/copilot/notes/quiz` |
| Answer and finish | Record score and missed questions in browser state. |
| Ask a doubt | Open [Chat](src/pages/CopilotChat.jsx); `POST /api/copilot/chat` returns the reply. |

## LearnRevision

```mermaid
flowchart TD
  Library["Document Library"] --> Extract["Extract text"]
  Extract --> Outline["Generate learning outline"]
  Outline --> Space["Learning Space"]
  Space --> Loop["ProofLoop"]
  Space --> Studio["Study Studio"]
  Space --> Graph["Knowledge Graph"]
  Space --> Tutor["Guided AI Tutor"]
  Space --> Diagram["Diagram Practice"]
  Tutor --> Evidence["Learning Evidence"]
  Diagram --> Evidence
  Loop --> Evidence
  Loop --> Exam["Exam Performance"]
  Studio --> Planner["Smart Planner"]
  Evidence --> Workspace[("Learning workspace")]
  Exam --> Workspace
  Space --> Workspace
```

[LearnRevision](src/pages/LearningWorkspace.jsx) keeps selected topics, outputs, links and evidence in the workspace. It loads and saves account data through `/api/copilot/learning/workspace` and maintains a browser copy. The backend stores the workspace in the database using [the workspace model](backend/app/models/learning_workspace.py).

| Area and button | Request and result |
| --- | --- |
| Command Hub, Learning mode or Revision mode | Select mode and open ProofLoop. Counts come from recorded workspace evidence. |
| Library, Upload document | Extract text with `POST /api/copilot/notes/extract` and add it to the library. |
| Library, Create learning outline | `POST /api/copilot/notes/learning-outline` creates modules, topics and prerequisite links. |
| Learning Space, Open topic | Select the topic and open ProofLoop. |
| ProofLoop, Generate seven learning layers | `POST /api/copilot/notes/learning-layers` returns the structured explanation. |
| ProofLoop, Explain back | `POST /api/copilot/notes/tutor-check` returns feedback and a score. |
| ProofLoop, Quick quiz | Open the Study Studio quiz tab. |
| Revision mode, Check answer | `POST /api/copilot/notes/exam-check` returns a score, feedback and a model answer. |
| Study Studio, Generate | Use the summary, flashcard or quiz endpoint for the selected topic. Missed quiz questions inform the next request. |
| Study Studio, Add review sessions | Allocate minutes using recorded learning scores and write dated sessions to the planner. |
| Graph, Add topic or link topics | Update workspace topics and relationships. Generated learning terms can also be added. |
| Tutor, Check understanding | `POST /api/copilot/notes/tutor-check` evaluates the answer. Two consecutive scores of at least 70 advance a step. |
| Tutor, Ask a question | `POST /api/copilot/chat` uses the selected topic context. |
| Tutor, Find videos | `GET /api/copilot/learning/videos` queries YouTube when configured. |
| Diagram, Evaluate diagram | `POST /api/copilot/notes/diagram-check` sends the drawing and source text for image evaluation. |
| Learning Evidence | Display recorded learning checks and scores. |
| Exam Performance, Start mock exam | Start a local countdown and score submitted answers by keyword coverage. |

## Activity feed and imports

```mermaid
flowchart LR
  Manual["Add achievement"] --> Feed["Activity feed"]
  GitHub["GitHub username or repository URL"] --> Fetch["Fetch public repositories"]
  Fetch --> Select["Select projects"]
  Select --> Feed
  Certificate["Certificate entry"] --> Feed
  Feed --> API["POST /api/activities"]
  API --> DB[("Activity records")]
  DB --> Resume["Resume Builder"]
  DB --> Portfolio["Portfolio preview"]
```

[Activity Feed](src/pages/ActivityFeed.jsx) filters entries by type. [Add Achievement](src/pages/AddAchievement.jsx) collects manual entries. [Import Data](src/pages/ImportData.jsx) handles repository lookup and certificate entry. [Activity routes](backend/app/routers/activities.py) store entries.

| Action | Result |
| --- | --- |
| Add achievement | Submit the form, then create an activity through `POST /api/activities`. |
| Fetch public repositories | `POST /api/import/github` returns repository metadata. |
| Add selected repositories | Save project activities with the repository URL. The resume and portfolio read project activities. |
| Certificate import | The current screen creates a draft from the filename. Review the fields before adding a course activity. It does not read the certificate contents. |
| Expand or filter | Change the feed presentation without creating a new record. |

## Resume and portfolio

```mermaid
flowchart LR
  Profile["Profile fields and photo"] --> Builder["Resume preview"]
  Activities["Activity records"] --> Builder
  Builder --> Rewrite["Optional bullet rewrite"]
  Rewrite --> AI["POST /api/copilot/regenerate-bullet"]
  AI --> Builder
  Builder --> Print["Browser print dialog"]
  Print --> PDF["Save as PDF"]
  Profile --> Portfolio["Portfolio preview"]
  Activities --> Portfolio
  Portfolio --> PortfolioPrint["Print portfolio"]
```

[Resume Builder](src/pages/ResumeBuilder.jsx) uses profile fields and activities. [PDF helper](src/utils/resumePdf.js) opens a print view. [Portfolio Generator](src/pages/PortfolioGenerator.jsx) controls section order and visibility in the preview.

| Action | Result |
| --- | --- |
| Toggle resume section | Show or hide the section in the preview and PDF options. |
| Rewrite bullet | Request a rewrite and show the returned text in the preview. |
| Export PDF | Open the print view and select Save as PDF. |
| Reorder portfolio section | Move the section in the current preview. |
| Copy or publish portfolio | Copy the displayed address or update preview state. Public hosting is not implemented by this control. |

## Career recommendations and opportunities

```mermaid
flowchart TD
  Profile["Profile, interests and activities"] --> Advice["Career recommendations"]
  Profile --> Radar["Skill Gap Radar"]
  Notes["Timetable and note evidence"] --> Radar
  Advice --> API["POST /api/copilot/career/suggest"]
  Radar --> Gap["POST /api/copilot/career/skill-gap"]
  Gap --> Listings["Recent listing sample"]
  API --> Suggestions["Suggested goals"]
  Gap --> Projects["Suggested projects"]
  Suggestions --> Feed["Activity feed"]
  Projects --> Planner["Smart Planner"]
```

[Career advisor](src/components/CareerAdvisorWidget.jsx) shows suggested projects, courses, internships and hackathons. [Skill Gap Radar](src/components/SkillGapRadar.jsx) compares supplied evidence with a listing sample. [Live opportunities](src/components/LiveOpportunities.jsx) loads available course and hackathon sources.

| Action | Result |
| --- | --- |
| Refresh recommendations | Request guidance using profile and activity data. |
| Compare skills | Send the role and study evidence to the skill gap endpoint. |
| Add suggested goal | Create an activity in the feed. |
| Add suggested project | Save a planner project for review. |
| Refresh opportunities | `GET /api/copilot/opportunities` returns the available listings. |

## Profile, reminders and preferences

[Profile settings](src/pages/ProfileSettings.jsx) edits academic information, skills, links and photo. Saving updates the profile in app state and, for a connected account, calls `PUT /api/auth/profile`. The profile PDF uses the current form data and activities.

[Reminders](src/pages/Reminders.jsx) adds and removes entries in the screen state and toggles displayed preferences. [Theme context](src/context/ThemeContext.jsx) saves the selected theme in browser storage. Subscription plan selection is displayed in settings. The renewal control currently shows a setup message.

## Onboarding and administration

The [onboarding screen](src/pages/Onboarding.jsx) collects academic setup and a timetable. Completing the steps updates the shared profile and schedule. Subject entries can be created through the attendance API.

The [administration screen](src/pages/AdminPanel.jsx) displays student records and attendance management controls. The [administration routes](backend/app/routers/admin.py) supply student details and handle attendance changes.

```mermaid
flowchart LR
  Setup["Onboarding form"] --> Profile["Profile update"]
  Setup --> Schedule["Local timetable"]
  Setup --> Subjects["Create subjects"]
  Profile --> Dashboard["Dashboard"]
  Schedule --> Dashboard
  Subjects --> Dashboard
  Admin["Administration view"] --> Records["Student records"]
  Records --> Attendance["Attendance update"]
  Attendance --> Records
```

## Storage and external calls

| Data | Location |
| --- | --- |
| Accounts, attendance, activities | Backend database |
| LearnRevision workspace | Backend database and browser copy |
| Timetable, planner, Notes documents and quiz history | Browser storage, with LearnRevision also syncing its library |
| Theme and some preferences | Browser storage |
| AI outputs | Returned by the backend and saved by the relevant screen |
| PDF export | Browser print view and the user’s chosen destination |

AI calls can include selected source text, answers or a diagram image. Image transcription and diagram evaluation depend on an image capable model. YouTube search and live listings depend on their external providers. See [environment settings](README.md#environment-settings).

## API route index

Paths below are relative to `/api`. The running backend exposes its complete route schema at `/docs`.

| Area | Routes | Source |
| --- | --- | --- |
| Health | `GET /health` | [Application](backend/app/main.py) |
| Account | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/profile` | [Account routes](backend/app/routers/auth.py) |
| Attendance | `GET /attendance`, `POST /attendance`, `DELETE /attendance/{id}`, `POST /attendance/{id}/log`, `POST /attendance/bulk`, `POST /attendance/calculate-whatif` | [Attendance routes](backend/app/routers/attendance.py) |
| Activities | `GET /activities`, `POST /activities`, `DELETE /activities/{id}` | [Activity routes](backend/app/routers/activities.py) |
| Imports | `POST /import/github`, `POST /import/github/commit`, `POST /import/certificate`, `POST /import/certificate/commit` | [Import routes](backend/app/routers/importer.py) |
| Planner | `GET /planner/tasks`, `POST /planner/tasks/{id}/toggle` | [Planner routes](backend/app/routers/planner.py) |
| Resume and portfolio | `GET /resume/compile`, `GET /resume/portfolio` | [Resume routes](backend/app/routers/resume.py) |
| Study and career | Chat, notes, learning workspace, career suggestions and opportunities | [Copilot routes](backend/app/routers/copilot.py) |
| Administration | Student and attendance management views | [Admin routes](backend/app/routers/admin.py) |

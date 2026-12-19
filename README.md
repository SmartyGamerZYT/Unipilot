[unipilot_readme.md](https://github.com/user-attachments/files/36580864/unipilot_readme.md)
# 🚀 UniPilot — Autonomous Academic Copilot & Career Accelerator

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://unipilot-delta.vercel.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-Fast%20Build-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-Dark%20Glassmorphism-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![React Router](https://img.shields.io/badge/React%20Router-v7-CA4245?style=for-the-badge&logo=react-router&logoColor=white)](https://reactrouter.com/)

> **One copilot for your entire academic life.**  
> Deterministic attendance calculator, AI notes & doubt solver, and exam planner paired with a unified living activity feed that continuously compiles your ATS-ready resume and personal portfolio website.

---

## ✨ Overview

**UniPilot** bridges the gap between day-to-day college survival and long-term career readiness. Instead of juggling separate apps for attendance tracking, exam prep, and resume building, UniPilot runs on a **Living Sync Architecture**: every hackathon, project, course, or GitHub repository you log automatically feeds into your master ATS-friendly resume and hosted portfolio website.

🔗 **Live Preview:** [https://unipilot-delta.vercel.app](https://unipilot-delta.vercel.app)

---

## 🧠 Key Features

### 🎓 Academic Copilot
* **Dashboard (`/dashboard`)**: Your daily command center featuring a live schedule strip with status badges, a Daily Focus Digest, an Attendance Risk Radar, and upcoming coursework deadlines.
* **Copilot Chat (`/chat`)**: Natural-language AI assistant with typing indicators, suggested prompt chips, and inline structured data rendering (such as interactive attendance diagnosis cards).
* **AI Notes & Doubt Solver (`/notes`)**: Drag-and-drop document upload with live processing statuses, AI-generated summaries, click-to-flip flashcards, and practice exam quizzes with instant explanations and score reports.
* **Attendance Analyzer (`/attendance`)**: Deterministic attendance calculator with one-click `Present (+1)` / `Absent` logging, an interactive *What-If* tolerance and recovery slider, and a bulk attendance marker.
* **Smart Academic Planner (`/planner`)**: Calendar and list views with auto-calculated study blocks, priority badges, and one-click *"Regenerate Plan"* functionality.
* **Timetable & Tasks (`/timetable`)**: Responsive weekly lecture grid paired with a coursework tracker (`Not started`, `In progress`, `Submitted`).
* **Reminders & Alerts (`/reminders`)**: Intelligent nudge center with desktop push notifications and audio chime toggles.

### 💼 Career Accelerator & Living Sync
* **Unified Activity Feed (`/feed`)**: Master chronological stream with category filter chips (*Hackathons*, *Courses*, *Internships*, *Projects*, *Responsibilities*), provenance tags (*Auto*, *Manual*, *Imported*), and expandable ATS bullet details.
* **Add Achievement Flow (`/add-achievement`)**: Tailored dynamic forms for Hackathons, Courses, Internships, Projects, and Leadership roles with confirmation toasts.
* **Automated Ingestion & Import (`/import`)**: Public GitHub repository fetcher displaying star/fork metrics with AI recruiter bullet generation, alongside optical certificate ingestion.
* **Master Resume Builder (`/resume`)**: Single-column, ATS-friendly live preview with interactive section toggles, per-bullet *"AI Rewrite"* buttons, and one-click PDF export.
* **Portfolio Website Generator (`/portfolio`)**: Live hosted preview inside a simulated browser frame (`alexrivera.unipilot.me`), drag/reorder section controls, and instant share-link copying.
* **Cross-Cutting Living Sync Indicator**: Persistent status badge (`✓ Synced` / `⟳ New activity available — Regenerate`) across the top bar, sidebar, resume builder, and portfolio generator.

### ⚙️ Core Experience & Settings
* **Landing & Auth Page (`/`)**: Dark-mode hero with neon accents, interactive feature cards, sticky mobile CTAs, and Google/Email authentication modals.
* **Onboarding Flow (`/onboarding`)**: Guided 4-step setup wizard covering Academic Context, AI Timetable setup, Course/Attendance thresholds, and GitHub connection.
* **Profile & Account Settings (`/profile`)**: Academic credentials editor, connected accounts manager, and a local-first *"Manage Data"* export/purge modal.

---

## ⚡ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | React 19 + Vite |
| **Styling** | Tailwind CSS (Custom dark theme, glassmorphism & neon accents) |
| **Routing** | React Router v7 |
| **Icons** | Lucide React + Custom SVG icons |
| **State Management** | React Context with live cross-module synchronization |
| **Deployment** | Vercel |

---

## 🗺️ Route Map

| Route | Module |
| :--- | :--- |
| `/` | Landing & Authentication |
| `/onboarding` | 4-Step Setup Wizard |
| `/dashboard` | Daily Command Center |
| `/chat` | AI Copilot Chat |
| `/notes` | AI Notes, Flashcards & Quizzes |
| `/attendance` | Deterministic Attendance Analyzer |
| `/planner` | Smart Academic Planner |
| `/timetable` | Weekly Timetable & Coursework |
| `/reminders` | Reminders & Alerts |
| `/feed` | Unified Activity Feed |
| `/add-achievement` | Dynamic Achievement Logger |
| `/import` | GitHub & Certificate Ingestion |
| `/resume` | ATS Master Resume Builder |
| `/portfolio` | Portfolio Website Generator |
| `/profile` | Profile & Local-First Data Settings |

---

## 🛠️ Getting Started

### Prerequisites
* **Node.js** (v18+ recommended)
* **npm** or **yarn**

### 1. Clone the repository
```bash
git clone https://github.com/swarajk24790-pixel/SIWS_program.git
cd SIWS_program
```

### 2. Install dependencies
```bash
npm install
```

### 3. Run the development server
```bash
npm run dev
```
Open [http://localhost:5173/](http://localhost:5173/) in your browser to view the app.

### 4. Build for production
```bash
npm run build
```

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to open an issue or submit a pull request to improve UniPilot.

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).

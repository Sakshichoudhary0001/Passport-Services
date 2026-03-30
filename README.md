# Passport Application Experience Redesign

Submission-ready prototype for the Anshumat Foundation passport application assignment.

## What is included

- `frontend/` - custom high-fidelity web prototype and assignment notes
- `backend/` - lightweight Node server, mock APIs, seeded demo user, and draft persistence
- `README.md` - setup instructions, product approach, and demo login
- `SUBMISSION-CHECKLIST.md` - requirement-by-requirement completion mapping

## Setup

### Prerequisites

- Node.js 18+ (tested with Node 24)

### Run locally

1. Open a terminal in the project root.
2. Start the app:

```bash
npm start
```

3. Open `http://localhost:3000`

No package install is required because the prototype uses the Node standard library only.

## Demo Login

Mandatory seeded user for evaluation:

- Email: `hire-me@anshumat.org`
- Password: `HireMe@2025!`

Also available in the OTP flow:

- Mobile: `+91 98765 43210`
- Demo OTP: `2025`

## Product Approach

This redesign focuses on reducing anxiety and confusion for first-time passport applicants by shifting the experience from one long transaction to a guided service flow.

### Core UX principles

- Show the path before the paperwork
- Break the form into short, meaningful steps
- Make documents explicit instead of implied
- Keep booking connected to readiness
- Always show save state and record access

### Key improvements implemented

- Mobile OTP-first onboarding with evaluator-friendly email login
- Application introduction screen with time estimate and required documents
- Dashboard for resume flow, status tracking, and exports
- Step-by-step form with progress indicator and autosave
- Clear document checklist with contextual notes
- Appointment booking with office and slot selection
- Confirmation screen with application ID, receipt access, and dashboard continuity
- Print-friendly export endpoints for application summary and receipt

## Tech Stack

- Frontend: Vanilla HTML, CSS, and JavaScript
- Backend: Node.js `http`, `fs`, `path`, and `crypto`
- Data: Seeded JSON written to `backend/data/db.json` at runtime

## Project Structure

```text
/frontend
  index.html
  styles.css
  app.js
  /docs
    problem-understanding.md
    user-flow.md
    information-architecture.md
    wireframes.md
    design-decisions.md
/backend
  server.js
  /lib
    application.js
    store.js
    uploads.js
  /data
    seed.js
README.md
SUBMISSION-CHECKLIST.md
package.json
```

## Reviewer Notes

- Homepage explains the problem framing and UX improvements.
- Assignment notes live inside `frontend/docs/`.
- The dashboard and confirmation screens demonstrate save, sync, export, and status tracking.
- File upload is simulated as metadata upload for prototype purposes.

## Design Deliverables in Repo

- Problem understanding: `frontend/docs/problem-understanding.md`
- User flow: `frontend/docs/user-flow.md`
- Information architecture: `frontend/docs/information-architecture.md`
- Low-fidelity wireframes: `frontend/docs/wireframes.md`
- Design decisions: `frontend/docs/design-decisions.md`

## Submission Status

This repository is ready for GitHub submission today.

Completed in code and docs:

- Homepage plus complete passport application flow
- Login, signup, OTP onboarding, application intro, dashboard, form, documents, booking, confirmation
- Save and sync messaging with autosave behavior
- Exportable summary and appointment receipt
- Seeded evaluator login
- Required UX documentation and rationale

Important note:

- This submission includes a coded high-fidelity prototype and in-repo documentation. If the reviewer strictly asks for a Figma link, that asset is not included inside this repository and would need to be shared separately.

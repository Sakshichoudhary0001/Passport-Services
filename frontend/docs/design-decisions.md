# Design Decisions

## Why this design is better

1. It reduces cognitive load by breaking the application into short steps.
2. It replaces hidden system behavior with visible status, progress, and save feedback.
3. It treats document upload as a guided checklist instead of a generic file step.
4. It keeps booking tied to readiness, which lowers avoidable confusion.
5. It keeps records accessible after submission, improving user confidence.

## What was simplified or changed

### Before

- Long form
- Weak orientation
- Generic document handling
- Booking as a separate stressful jump
- Low reassurance after submission

### After

- Structured journey with clear stage transitions
- Onboarding screen that explains time, steps, and documents
- Dashboard as the anchor for save, sync, and status
- Checklist-driven document upload with contextual notes
- Booking summary and confirmation connected to exports and next steps

## Key UX decisions

### 1. OTP-first login

The preferred onboarding path is lighter for new users and reduces the barrier to entry. Email login still exists for evaluators and repeat usage.

### 2. Dashboard before deep form work

The dashboard gives users a stable home for status, sync, resume, and exports. This improves confidence for long-form tasks.

### 3. Autosave with visible feedback

Users need to know that progress is safe. The interface shows saving state and last saved time instead of assuming trust.

### 4. Step-by-step form design

A progressive form prevents overwhelm, improves scannability, and makes errors easier to correct because they stay close to the relevant fields.

### 5. Document guidance in plain language

Each document card explains what qualifies and why it matters. This is more useful than a bare upload label.

### 6. Booking connected to readiness

Users should not feel like booking is an isolated task. The design shows document completion, office choice, slot selection, and what to carry in one connected flow.

### 7. Confirmation focused on reassurance

The confirmation screen is designed to answer the user's real questions immediately:

1. Was it submitted?
2. What is my application ID?
3. When is my appointment?
4. Where is my receipt?
5. Can I access this again later?

const app = document.getElementById("app");

const PUBLIC_ROUTES = new Set(["home", "login"]);
const DOC_LINKS = [
  { label: "Problem understanding", href: "/docs/problem-understanding.md" },
  { label: "User flow", href: "/docs/user-flow.md" },
  { label: "Information architecture", href: "/docs/information-architecture.md" },
  { label: "Wireframes", href: "/docs/wireframes.md" },
  { label: "Design decisions", href: "/docs/design-decisions.md" },
];

const FORM_STEPS = [
  {
    id: "personal",
    title: "Personal details",
    description: "Start with identity details that should match your passport proofs exactly.",
    helper: "Use the same spelling that appears on your identity and birth proof documents.",
    fields: [
      { key: "firstName", label: "First name", type: "text", required: true },
      { key: "lastName", label: "Last name", type: "text", required: true },
      {
        key: "gender",
        label: "Gender",
        type: "select",
        required: true,
        options: ["Male", "Female", "Non-binary", "Prefer not to say"],
      },
      { key: "placeOfBirth", label: "Place of birth", type: "text", required: true },
      {
        key: "nationality",
        label: "Nationality",
        type: "text",
        required: true,
        readonly: true,
      },
    ],
  },
  {
    id: "contact",
    title: "Contact and address",
    description: "This is the address used for police verification and passport delivery updates.",
    helper: "If you recently moved, keep the current address proof ready before you continue.",
    fields: [
      { key: "email", label: "Email address", type: "email", required: true },
      { key: "mobile", label: "Mobile number", type: "tel", required: true },
      { key: "addressLine1", label: "Current address", type: "text", required: true },
      { key: "addressLine2", label: "Landmark or area", type: "text", required: false },
      { key: "city", label: "City", type: "text", required: true },
      { key: "state", label: "State", type: "text", required: true },
      { key: "postalCode", label: "Postal code", type: "text", required: true },
    ],
  },
  {
    id: "travel",
    title: "Passport preferences",
    description: "Capture why the passport is needed and the service details that affect booking.",
    helper: "Students and job seekers often choose the standard service, then move faster only if needed.",
    fields: [
      {
        key: "passportBooklet",
        label: "Booklet type",
        type: "select",
        required: true,
        options: ["36 pages", "60 pages"],
      },
      {
        key: "applicationReason",
        label: "Reason for application",
        type: "textarea",
        required: true,
      },
      { key: "policeVerificationCity", label: "Police verification city", type: "text", required: true },
      {
        key: "urgency",
        label: "When do you need it?",
        type: "select",
        required: true,
        options: ["Within 30 days", "Within 2 months", "No rush"],
      },
    ],
  },
  {
    id: "emergency",
    title: "Emergency contact",
    description: "One backup contact gives first-time applicants more confidence if any issue appears later.",
    helper: "Choose someone who can be reached during the day and knows your current address.",
    fields: [
      { key: "contactName", label: "Emergency contact name", type: "text", required: true },
      { key: "relationship", label: "Relationship", type: "text", required: true },
      { key: "phone", label: "Phone number", type: "tel", required: true },
    ],
  },
];

const state = {
  route: normalizeRoute(window.location.hash),
  authToken: window.localStorage.getItem("passport-token") || "",
  user: null,
  application: null,
  checkpoints: [],
  appointmentSlots: [],
  selectedOfficeId: "",
  selectedSlotKey: "",
  syncStatus: "idle",
  syncMessage: "Your progress is ready to save.",
  activeFormStep: 0,
  formErrors: {},
  isLoading: true,
  authView: "otp",
  otpRequested: false,
  demoOtp: "",
  authDraft: {
    mobile: "",
    otpCode: "",
    email: "",
    password: "",
    signupFullName: "",
    signupDob: "",
    signupCity: "Bengaluru",
    signupEmail: "",
    signupMobile: "",
    signupPassword: "",
  },
  toast: null,
};

let saveTimer = null;
let toastTimer = null;

function normalizeRoute(hashValue) {
  const nextRoute = String(hashValue || "")
    .replace(/^#\/?/, "")
    .trim();

  return nextRoute || "home";
}

function setRoute(route) {
  const target = `#/${route}`;
  if (window.location.hash === target) {
    state.route = route;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    render();
    return;
  }

  window.location.hash = target;
}

function isAuthenticated() {
  return Boolean(state.authToken && state.user && state.application);
}

function setToast(message, type = "info") {
  state.toast = { message, type };
  renderToast();

  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    state.toast = null;
    renderToast();
  }, 3200);
}

function renderToast() {
  const existingToast = document.querySelector("[data-toast]");

  if (!state.toast) {
    if (existingToast) {
      existingToast.remove();
    }
    return;
  }

  const tone = state.toast.type === "error" ? "is-error" : state.toast.type === "success" ? "is-success" : "";
  const markup = `<div class="toast ${tone}" data-toast>${escapeHtml(state.toast.message)}</div>`;

  if (existingToast) {
    existingToast.outerHTML = markup;
    return;
  }

  document.body.insertAdjacentHTML("beforeend", markup);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatDate(dateValue) {
  if (!dateValue) {
    return "Not selected";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(dateValue));
}

function formatDateTime(dateValue) {
  if (!dateValue) {
    return "Not saved yet";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(dateValue));
}

function formatSavedLabel() {
  if (state.syncStatus === "saving") {
    return "Saving your draft...";
  }

  if (state.syncStatus === "error") {
    return "Could not save. Please retry.";
  }

  if (state.application?.lastSavedAt) {
    return `Last saved ${formatDateTime(state.application.lastSavedAt)}`;
  }

  return state.syncMessage;
}

function updateSyncUI() {
  document.querySelectorAll("[data-sync-pill]").forEach((pill) => {
    pill.dataset.state = state.syncStatus;
  });

  document.querySelectorAll("[data-sync-label]").forEach((label) => {
    label.textContent = formatSavedLabel();
  });
}

function clearSession() {
  state.authToken = "";
  state.user = null;
  state.application = null;
  state.checkpoints = [];
  state.appointmentSlots = [];
  state.selectedOfficeId = "";
  state.selectedSlotKey = "";
  state.syncStatus = "idle";
  window.localStorage.removeItem("passport-token");
}

function setSession(payload) {
  state.authToken = payload.token;
  state.user = payload.user;
  state.application = payload.application;
  state.checkpoints = [];
  state.selectedOfficeId = "";
  state.selectedSlotKey = "";
  window.localStorage.setItem("passport-token", payload.token);
  syncAppointmentSelection();
}

async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (state.authToken) {
    headers.Authorization = `Bearer ${state.authToken}`;
  }

  const response = await window.fetch(path, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json() : await response.text();

  if (!response.ok) {
    if (response.status === 401 && !String(path).startsWith("/api/auth/")) {
      clearSession();
      setRoute("login");
    }

    throw new Error(payload.error || "Something went wrong.");
  }

  return payload;
}

function requiredDocumentsUploaded() {
  return state.application?.documents.filter((doc) => doc.required).every((doc) => doc.uploaded);
}

function nextActionLabel() {
  if (!state.application) {
    return "Start a new application";
  }

  if (state.application.status === "submitted") {
    return "View confirmation";
  }

  if (!requiredDocumentsUploaded()) {
    return "Upload your documents";
  }

  if (!state.application.appointment.time) {
    return "Book an appointment";
  }

  return "Resume your application";
}

function render() {
  if (state.isLoading) {
    app.innerHTML = `
      <main class="loading-shell">
        <p>Preparing the passport application prototype...</p>
      </main>
    `;
    renderToast();
    return;
  }

  const content = renderRoute();

  app.innerHTML = `
    <div class="app-shell">
      ${renderTopbar()}
      <main class="screen">${content}</main>
      ${renderFooter()}
    </div>
  `;

  updateSyncUI();
  renderToast();
}

function renderRoute() {
  switch (state.route) {
    case "login":
      return renderAuthScreen();
    case "intro":
      return renderIntroScreen();
    case "dashboard":
      return renderDashboardScreen();
    case "form":
      return renderFormScreen();
    case "documents":
      return renderDocumentsScreen();
    case "appointment":
      return renderAppointmentScreen();
    case "confirmation":
      return renderConfirmationScreen();
    default:
      return renderHomeScreen();
  }
}

function renderTopbar() {
  const links = isAuthenticated()
    ? [
        { label: "Home", route: "home" },
        { label: "Dashboard", route: "dashboard" },
        { label: "Application", route: "form" },
        { label: "Documents", route: "documents" },
        { label: "Appointment", route: "appointment" },
      ]
    : [
        { label: "Home", route: "home" },
        { label: "Sign in", route: "login" },
      ];

  return `
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand">
          <div class="brand-mark">PS</div>
          <div class="brand-copy">
            <strong>Passport Services</strong>
            <span>Clear guidance for first-time applicants</span>
          </div>
        </div>
        <nav class="nav-links" aria-label="Main navigation">
          ${links
            .map(
              (link) => `
                <button class="nav-link ${state.route === link.route ? "is-active" : ""}" data-route="${link.route}">
                  ${link.label}
                </button>
              `,
            )
            .join("")}
          ${
            isAuthenticated()
              ? `
                <span class="sync-pill" data-sync-pill data-state="${state.syncStatus}">
                  <span data-sync-label>${formatSavedLabel()}</span>
                </span>
                <button class="nav-link-ghost" data-action="logout">Log out</button>
              `
              : ""
          }
        </nav>
      </div>
    </header>
  `;
}

function renderFooter() {
  return `
    <footer class="footer">
      <div class="footer-inner">
        <span>Submission-ready prototype with frontend, backend, seeded demo user, and design notes.</span>
        <div class="footer-links">
          ${DOC_LINKS.map((doc) => `<a href="${doc.href}" target="_blank" rel="noreferrer">${doc.label}</a>`).join("")}
        </div>
      </div>
    </footer>
  `;
}

function renderHomeScreen() {
  return `
    <section class="hero-grid">
      <div class="hero-copy">
        <span class="eyebrow">Passport application redesign assignment</span>
        <h1>Reduce anxiety. Guide every step. Save progress automatically.</h1>
        <p>
          This redesigned web journey focuses on first-time applicants who often feel overwhelmed by long forms,
          unclear document rules, and stressful appointment booking. The experience turns that into a guided, saveable
          flow with visible progress, plain-language instructions, and record access after submission.
        </p>
        <div class="hero-actions">
          <button class="button" data-action="start-flow">${isAuthenticated() ? nextActionLabel() : "Start the guided flow"}</button>
          <a class="button-secondary" href="/docs/design-decisions.md" target="_blank" rel="noreferrer">Read design decisions</a>
        </div>
        <div class="guide-strip" style="margin-top: 24px;">
          <strong>What this prototype demonstrates</strong>
          <span class="panel-hint">
            Onboarding, login and signup, dashboard, step-by-step form, autosave, document checklist, appointment
            booking, confirmation, export access, and supporting assignment documentation.
          </span>
        </div>
      </div>
      <aside class="passport-card">
        <div class="passport-header">
          <div>
            <strong>Passport Services</strong>
            <span>Fresh passport for students, job seekers, and first-time users</span>
          </div>
          <div class="passport-seal">Ready to travel</div>
        </div>
        <div class="passport-body">
          <div class="passport-stat">
            <span class="tiny-copy">Expected time to complete</span>
            <strong>18 min</strong>
            <span class="tiny-copy">with autosave and a guided checklist</span>
          </div>
          <div class="passport-lines">
            <div class="passport-line">
              <label>Flow</label>
              <span>Login, onboarding, form, documents, booking, confirmation</span>
            </div>
            <div class="passport-line">
              <label>Support</label>
              <span>Contextual help, inline validation, save and resume later</span>
            </div>
            <div class="passport-line">
              <label>Confidence</label>
              <span>Application ID, receipt export, email confirmation, dashboard access</span>
            </div>
          </div>
        </div>
      </aside>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Problem understanding</h2>
          <p class="section-subtitle">The redesign targets the moments where real users feel stuck, uncertain, or afraid of making a mistake.</p>
        </div>
      </div>
      <div class="story-grid">
        <article class="story-card">
          <span class="metric-pill">Issue 1</span>
          <strong>Form overload creates drop-off</strong>
          <p>People face too many fields at once, do not know how long it will take, and worry that leaving the page means losing progress.</p>
        </article>
        <article class="story-card">
          <span class="metric-pill">Issue 2</span>
          <strong>Document rules feel vague and risky</strong>
          <p>Applicants struggle to understand which proof fits each requirement and whether names, dates, and addresses must match perfectly.</p>
        </article>
        <article class="story-card">
          <span class="metric-pill">Issue 3</span>
          <strong>Booking is disconnected from readiness</strong>
          <p>Users reach appointment selection without clarity on what to bring, what happens next, or how to retrieve their records after submission.</p>
        </article>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Key UX improvements</h2>
          <p class="section-subtitle">The product moves from a single intimidating transaction to a guided service experience.</p>
        </div>
      </div>
      <div class="metrics-grid">
        <article class="metric-card">
          <span class="micro-pill">Form experience</span>
          <strong>Step-based</strong>
          <p>Short focused sections with visible progress and calm helper text.</p>
        </article>
        <article class="metric-card">
          <span class="micro-pill">Save and sync</span>
          <strong>Autosave</strong>
          <p>Every draft update shows saving state and last saved time to reduce fear of losing work.</p>
        </article>
        <article class="metric-card">
          <span class="micro-pill">Document clarity</span>
          <strong>Checklist</strong>
          <p>Each proof explains what qualifies, why it is needed, and what must match.</p>
        </article>
        <article class="metric-card">
          <span class="micro-pill">Record access</span>
          <strong>Exportable</strong>
          <p>Users keep an application ID, dashboard history, receipt access, and a print-friendly export.</p>
        </article>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Wireframe snapshots</h2>
          <p class="section-subtitle">Low-fidelity structure for the mandatory screens, included in-repo as markdown and previewed here.</p>
        </div>
        <a class="button-ghost" href="/docs/wireframes.md" target="_blank" rel="noreferrer">Open full wireframes</a>
      </div>
      <div class="docs-grid">
        ${renderWireframePreview("Homepage")}
        ${renderWireframePreview("Start application")}
        ${renderWireframePreview("Form page")}
        ${renderWireframePreview("Document upload")}
        ${renderWireframePreview("Appointment booking")}
        ${renderWireframePreview("Confirmation")}
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Assignment artifacts</h2>
          <p class="section-subtitle">Every required deliverable is documented directly in the repository for quick review.</p>
        </div>
      </div>
      <div class="docs-grid">
        ${DOC_LINKS.map(
          (doc) => `
            <article class="doc-card">
              <strong>${doc.label}</strong>
              <p>Open the supporting note for thinking, structure, flow, and rationale behind the experience.</p>
              <a class="button-secondary" href="${doc.href}" target="_blank" rel="noreferrer">Open note</a>
            </article>
          `,
        ).join("")}
      </div>
    </section>
  `;
}

function renderWireframePreview(title) {
  return `
    <article class="wireframe-card">
      <h3 class="wireframe-title">${title}</h3>
      <div class="wireframe-shell">
        <div class="wireframe-bar"></div>
        <div class="wireframe-pill"></div>
        <div class="wireframe-line is-mid"></div>
        <div class="wireframe-line is-short"></div>
        <div class="wireframe-grid">
          <div class="wireframe-box"></div>
          <div class="wireframe-box"></div>
          <div class="wireframe-slot"></div>
          <div class="wireframe-slot"></div>
        </div>
      </div>
    </article>
  `;
}

function renderAuthScreen() {
  return `
    <section class="auth-shell">
      <article class="auth-card">
        <span class="eyebrow">User onboarding flow</span>
        <h2>Start with the lightest sign-in option, then guide new users from there.</h2>
        <p>Mobile OTP is the preferred path for first-time applicants, while email and password remain available for evaluator access and repeat sessions.</p>
        <div class="auth-switches">
          ${renderAuthSwitch("otp", "Mobile OTP")}
          ${renderAuthSwitch("email", "Email login")}
          ${renderAuthSwitch("signup", "Create account")}
        </div>
        ${renderAuthView()}
        <div class="demo-box">
          <strong>Mandatory evaluator login</strong>
          <div class="demo-creds">
            <span>Email: hire-me@anshumat.org</span>
            <span>Password: HireMe@2025!</span>
            <span>Demo mobile: +91 98765 43210, OTP: 2025</span>
          </div>
          <div class="auth-actions">
            <button class="button-secondary" data-action="fill-demo-email">Use demo email login</button>
            <button class="button-ghost" data-action="fill-demo-mobile">Use demo OTP login</button>
          </div>
        </div>
      </article>

      <aside class="auth-visual">
        <article class="glass-card">
          <span class="eyebrow">Why this feels calmer</span>
          <h3 class="panel-title">First-time applicants see the path before the paperwork.</h3>
          <div class="step-ribbon">
            <span class="step-chip">1. Sign in securely</span>
            <span class="step-chip">2. Review steps and documents</span>
            <span class="step-chip">3. Fill one section at a time</span>
            <span class="step-chip">4. Save progress automatically</span>
            <span class="step-chip">5. Book and confirm</span>
          </div>
        </article>
        <article class="glass-card">
          <span class="eyebrow">Product thinking</span>
          <ul class="guidance-list">
            <li>A draft is created as soon as the user enters the application.</li>
            <li>Progress, sync state, and last saved time are visible on every key step.</li>
            <li>After submission, the dashboard remains the single place to revisit records and receipts.</li>
          </ul>
        </article>
      </aside>
    </section>
  `;
}

function renderAuthSwitch(id, label) {
  return `
    <button class="toggle-chip ${state.authView === id ? "is-active" : ""}" data-action="switch-auth" data-auth-view="${id}">
      ${label}
    </button>
  `;
}

function renderAuthView() {
  if (state.authView === "email") {
    return `
      <form id="email-login-form" class="form-stack">
        <div class="field">
          <label for="login-email">Email address</label>
          <input id="login-email" name="email" type="email" value="${escapeHtml(state.authDraft.email)}" required />
        </div>
        <div class="field">
          <label for="login-password">Password</label>
          <input id="login-password" name="password" type="password" value="${escapeHtml(state.authDraft.password)}" required />
        </div>
        <div class="auth-actions">
          <button class="button" type="submit">Log in</button>
        </div>
      </form>
    `;
  }

  if (state.authView === "signup") {
    return `
      <form id="signup-form" class="form-stack">
        <div class="field-grid">
          <div class="field">
            <label for="signup-name">Full name</label>
            <input id="signup-name" name="fullName" type="text" value="${escapeHtml(state.authDraft.signupFullName)}" required />
          </div>
          <div class="field">
            <label for="signup-dob">Date of birth</label>
            <input id="signup-dob" name="dob" type="date" value="${escapeHtml(state.authDraft.signupDob)}" required />
          </div>
          <div class="field">
            <label for="signup-city">City</label>
            <input id="signup-city" name="city" type="text" value="${escapeHtml(state.authDraft.signupCity)}" required />
          </div>
          <div class="field">
            <label for="signup-mobile">Mobile number</label>
            <input id="signup-mobile" name="mobile" type="tel" value="${escapeHtml(state.authDraft.signupMobile)}" required />
          </div>
          <div class="field">
            <label for="signup-email">Email</label>
            <input id="signup-email" name="email" type="email" value="${escapeHtml(state.authDraft.signupEmail)}" required />
          </div>
          <div class="field">
            <label for="signup-password">Password</label>
            <input id="signup-password" name="password" type="password" value="${escapeHtml(state.authDraft.signupPassword)}" required />
          </div>
        </div>
        <div class="auth-actions">
          <button class="button" type="submit">Create account</button>
        </div>
      </form>
    `;
  }

  return `
    <div class="form-stack">
      <form id="otp-request-form" class="form-stack">
        <div class="field">
          <label for="otp-mobile">Mobile number</label>
          <input id="otp-mobile" name="mobile" type="tel" value="${escapeHtml(state.authDraft.mobile)}" placeholder="+91 98765 43210" required />
          <span class="field-help">Mobile OTP is the preferred entry point for first-time applicants because it avoids password friction.</span>
        </div>
        <div class="auth-actions">
          <button class="button" type="submit">Send OTP</button>
        </div>
      </form>
      ${
        state.otpRequested
          ? `
            <form id="otp-verify-form" class="form-stack">
              <div class="callout">
                <strong>Demo OTP generated</strong>
                <span class="panel-hint">Use the code <strong>${state.demoOtp}</strong> to continue in this prototype.</span>
              </div>
              <div class="field">
                <label for="otp-code">Enter OTP</label>
                <input id="otp-code" name="otpCode" type="text" value="${escapeHtml(state.authDraft.otpCode)}" required />
              </div>
              <div class="auth-actions">
                <button class="button" type="submit">Verify and continue</button>
              </div>
            </form>
          `
          : ""
      }
    </div>
  `;
}

function renderIntroScreen() {
  const onboarding = state.application.onboarding;

  return `
    <section class="intro-grid">
      <div class="intro-main">
        <article class="panel">
          <span class="eyebrow">Application introduction</span>
          <h2 class="panel-title">Know the path before you start filling details.</h2>
          <p>
            This step reduces anxiety by showing what the application needs, how long it should take, and which documents to keep nearby.
          </p>
          <form id="onboarding-form" class="form-stack">
            <div class="field-grid">
              <div class="field">
                <label for="onboard-name">Full name</label>
                <input id="onboard-name" name="fullName" type="text" value="${escapeHtml(onboarding.fullName)}" required />
              </div>
              <div class="field">
                <label for="onboard-dob">Date of birth</label>
                <input id="onboard-dob" name="dob" type="date" value="${escapeHtml(onboarding.dob)}" required />
              </div>
              <div class="field">
                <label for="onboard-city">City</label>
                <input id="onboard-city" name="city" type="text" value="${escapeHtml(onboarding.city)}" required />
              </div>
              <div class="field">
                <label for="onboard-passport-type">Application type</label>
                <select id="onboard-passport-type" name="passportType">
                  ${["Fresh Passport", "Renewal", "Tatkaal"].map((option) => `<option value="${option}" ${onboarding.passportType === option ? "selected" : ""}>${option}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="auth-actions">
              <button class="button" type="submit">Start new passport application</button>
              <button class="button-secondary" type="button" data-route="dashboard">Save and open dashboard</button>
            </div>
          </form>
        </article>
      </div>

      <aside class="intro-aside">
        <article class="progress-card">
          <span class="eyebrow">Before you begin</span>
          <div class="progress-track">
            <div class="summary-row">
              <span>Estimated time</span>
              <strong>${onboarding.timeEstimate}</strong>
            </div>
            <div class="summary-row">
              <span>Progress protection</span>
              <strong>Autosave enabled</strong>
            </div>
            <div class="summary-row">
              <span>Application ID</span>
              <strong>${state.application.id}</strong>
            </div>
          </div>
        </article>
        <article class="panel">
          <h3 class="mini-title">Documents to keep ready</h3>
          <ul class="checklist">
            ${onboarding.keyDocs.map((doc) => `<li>${doc}</li>`).join("")}
          </ul>
        </article>
        <article class="panel">
          <h3 class="mini-title">What happens next</h3>
          <ul class="timeline-list">
            <li>Fill the application in four short sections with live progress.</li>
            <li>Upload each proof from a clear checklist instead of guessing document categories.</li>
            <li>Book an appointment only after the essentials are ready, then keep the receipt in your dashboard.</li>
          </ul>
        </article>
      </aside>
    </section>
  `;
}

function renderDashboardScreen() {
  const appStatus = state.application.status === "submitted" ? "Submitted" : "Draft in progress";
  const lastSaved = state.application.lastSavedAt ? formatDateTime(state.application.lastSavedAt) : "Not saved yet";

  return `
    <section class="dashboard-grid">
      <div class="dashboard-main">
        <article class="dashboard-panel">
          <span class="eyebrow">Dashboard</span>
          <h2 class="panel-title">Welcome back, ${escapeHtml(state.user.name.split(" ")[0])}.</h2>
          <p>Your dashboard keeps the application, sync history, exports, and booking status in one place so you can return without confusion.</p>
          <div class="status-row" style="margin-top: 22px;">
            <div>
              <strong>${appStatus}</strong>
              <span class="panel-hint">Application ID: ${state.application.id}</span>
            </div>
            <span class="status-pill ${state.application.status === "submitted" ? "" : "is-draft"}">${appStatus}</span>
          </div>
          <div class="progress-track" style="margin-top: 22px;">
            <div class="summary-row">
              <span>Overall completion</span>
              <strong>${state.application.completion}%</strong>
            </div>
            <div class="progress-bar">
              <div class="progress-fill" style="width: ${state.application.completion}%"></div>
            </div>
            <div class="summary-row">
              <span>Last saved</span>
              <strong>${lastSaved}</strong>
            </div>
          </div>
          <div class="hero-actions">
            <button class="button" data-route="${state.application.status === "submitted" ? "confirmation" : "form"}">
              ${state.application.status === "submitted" ? "View submitted application" : "Resume application"}
            </button>
            <button class="button-secondary" data-route="documents">Review documents</button>
            <button class="button-ghost" data-action="open-export-application">Open print-friendly summary</button>
          </div>
        </article>

        <div class="docs-grid">
          <article class="status-card">
            <strong>Applications</strong>
            <p>One active application stays visible with a clear next step instead of burying progress behind menus.</p>
          </article>
          <article class="status-card">
            <strong>Status tracking</strong>
            <p>Every checkpoint is visible, so users know whether they still need documents, booking, or final submission.</p>
          </article>
          <article class="status-card">
            <strong>Cloud access</strong>
            <p>Users can reopen their record, export the summary, and revisit the receipt anytime from the same dashboard.</p>
          </article>
        </div>
      </div>

      <aside class="dashboard-aside">
        <article class="progress-card">
          <h3 class="mini-title">Current checkpoints</h3>
          <div style="margin-top: 18px;">
            ${state.checkpoints
              .map(
                (checkpoint) => `
                  <div class="checkpoint">
                    <div>
                      <strong>${checkpoint.step}</strong>
                    </div>
                    <span class="status-pill ${checkpoint.done ? "" : "is-pending"}">${checkpoint.done ? "Done" : "Pending"}</span>
                  </div>
                `,
              )
              .join("")}
          </div>
        </article>
        <article class="panel">
          <h3 class="mini-title">Record access</h3>
          <ul class="guidance-list">
            <li>Application summary stays available in the dashboard.</li>
            <li>The appointment receipt can be reopened in a print-friendly export.</li>
            <li>Application ID can be copied and shared for follow-up.</li>
          </ul>
          <div class="auth-actions">
            <button class="button-secondary" data-action="open-export-application">Open summary</button>
            <button class="button-ghost" data-action="open-export-receipt">Open receipt</button>
          </div>
        </article>
      </aside>
    </section>
  `;
}

function renderFormScreen() {
  const step = FORM_STEPS[state.activeFormStep];
  const stepData = state.application.form[step.id];
  const errorEntries = Object.entries(state.formErrors).filter(([key]) => key.startsWith(`${step.id}.`));

  return `
    <section class="form-grid">
      <div class="form-main">
        <article class="panel">
          <span class="eyebrow">Step-by-step application form</span>
          <h2 class="panel-title">${step.title}</h2>
          <p>${step.description}</p>
          <div class="stepper">
            ${FORM_STEPS.map((item, index) => renderStepCard(item, index)).join("")}
          </div>
          ${
            errorEntries.length
              ? `
                <div class="callout">
                  <strong>Please fix these fields before moving ahead</strong>
                  <ul class="guidance-list">
                    ${errorEntries.map(([, message]) => `<li>${message}</li>`).join("")}
                  </ul>
                </div>
              `
              : ""
          }
          <div class="field-grid">
            ${step.fields.map((field) => renderFormField(step.id, field, stepData[field.key])).join("")}
          </div>
          <div class="form-footer">
            <div class="panel-hint">${step.helper}</div>
            <div class="auth-actions">
              <button class="button-secondary" data-action="form-prev" ${state.activeFormStep === 0 ? "disabled" : ""}>Previous step</button>
              <button class="button" data-action="form-next">${state.activeFormStep === FORM_STEPS.length - 1 ? "Save and review documents" : "Next step"}</button>
            </div>
          </div>
        </article>
      </div>

      <aside class="form-aside">
        <article class="progress-card">
          <span class="eyebrow">Progress saved</span>
          <div class="summary-row">
            <span>Current step</span>
            <strong>${state.activeFormStep + 1} of ${FORM_STEPS.length}</strong>
          </div>
          <div class="summary-row">
            <span>Completion</span>
            <strong>${state.application.completion}%</strong>
          </div>
          <div class="progress-bar" style="margin-top: 14px;">
            <div class="progress-fill" style="width: ${state.application.completion}%"></div>
          </div>
          <div class="guide-strip" style="margin-top: 18px;">
            <strong data-sync-label>${formatSavedLabel()}</strong>
            <span class="panel-hint">You can leave and come back from the dashboard without losing this draft.</span>
          </div>
        </article>
        <article class="panel">
          <h3 class="mini-title">How the redesign reduces confusion</h3>
          <ul class="guidance-list">
            <li>Only one section is visible at a time, so users do not scan an overwhelming page.</li>
            <li>Each step has a short reason and helper copy tied to the exact data being requested.</li>
            <li>Errors are specific and attached to the step where the user can fix them immediately.</li>
          </ul>
        </article>
      </aside>
    </section>
  `;
}

function renderStepCard(item, index) {
  let className = "step";
  if (index === state.activeFormStep) {
    className += " is-active";
  } else if (index < state.activeFormStep) {
    className += " is-complete";
  }

  return `
    <button class="${className}" data-action="jump-step" data-step-index="${index}">
      <small>Step ${index + 1}</small>
      <strong>${item.title}</strong>
    </button>
  `;
}

function renderFormField(group, field, value) {
  const errorKey = `${group}.${field.key}`;
  const error = state.formErrors[errorKey];
  const className = `field ${error ? "is-error" : ""}`;

  if (field.type === "select") {
    return `
      <div class="${className}">
        <label for="${group}-${field.key}">${field.label}</label>
        <select id="${group}-${field.key}" data-form-group="${group}" data-form-field="${field.key}" ${field.required ? "required" : ""} ${field.readonly ? "disabled" : ""}>
          ${!value && !field.readonly ? `<option value="">Select an option</option>` : ""}
          ${field.options
            .map((option) => `<option value="${escapeHtml(option)}" ${value === option ? "selected" : ""}>${option}</option>`)
            .join("")}
        </select>
        ${error ? `<span class="error-text">${error}</span>` : ""}
      </div>
    `;
  }

  if (field.type === "textarea") {
    return `
      <div class="${className}" style="grid-column: 1 / -1;">
        <label for="${group}-${field.key}">${field.label}</label>
        <textarea id="${group}-${field.key}" data-form-group="${group}" data-form-field="${field.key}" ${field.required ? "required" : ""}>${escapeHtml(value || "")}</textarea>
        ${error ? `<span class="error-text">${error}</span>` : ""}
      </div>
    `;
  }

  return `
    <div class="${className}">
      <label for="${group}-${field.key}">${field.label}</label>
      <input
        id="${group}-${field.key}"
        type="${field.type}"
        value="${escapeHtml(value || "")}"
        data-form-group="${group}"
        data-form-field="${field.key}"
        ${field.required ? "required" : ""}
        ${field.readonly ? "readonly" : ""}
      />
      ${error ? `<span class="error-text">${error}</span>` : ""}
    </div>
  `;
}

function renderDocumentsScreen() {
  const requiredCount = state.application.documents.filter((doc) => doc.required).length;
  const uploadedCount = state.application.documents.filter((doc) => doc.required && doc.uploaded).length;
  const progressWidth = requiredCount ? (uploadedCount / requiredCount) * 100 : 0;

  return `
    <section class="documents-grid">
      <div class="documents-main">
        <article class="panel">
          <span class="eyebrow">Document clarity</span>
          <h2 class="panel-title">Upload proofs from a checklist, not from memory.</h2>
          <p>Every requirement explains what counts, what must match, and why it matters. That cuts the guesswork that often causes rejections and drop-off.</p>
          <div class="documents-list" style="margin-top: 20px;">
            ${state.application.documents.map((document) => renderDocumentCard(document)).join("")}
          </div>
        </article>
      </div>

      <aside class="documents-aside">
        <article class="progress-card">
          <h3 class="mini-title">Upload progress</h3>
          <div class="summary-row" style="margin-top: 16px;">
            <span>Required proofs uploaded</span>
            <strong>${uploadedCount} of ${requiredCount}</strong>
          </div>
          <div class="progress-bar" style="margin-top: 14px;">
            <div class="progress-fill" style="width: ${progressWidth}%"></div>
          </div>
          <div class="auth-actions" style="margin-top: 18px;">
            <button class="button" data-action="documents-next" ${requiredDocumentsUploaded() ? "" : "disabled"}>Continue to booking</button>
            <button class="button-secondary" data-route="dashboard">Save and return later</button>
          </div>
        </article>
        <article class="panel">
          <h3 class="mini-title">Upload tips</h3>
          <ul class="guidance-list">
            <li>Use files where the name and address are readable without zooming.</li>
            <li>If a detail does not match the form, fix the form first so the relationship stays clear.</li>
            <li>Original documents still need to be carried on appointment day for verification.</li>
          </ul>
        </article>
      </aside>
    </section>
  `;
}

function renderDocumentCard(document) {
  return `
    <article class="doc-card">
      <div class="doc-row">
        <div>
          <strong>${document.label}${document.required ? " (Required)" : " (Optional)"}</strong>
          <p>${document.description}</p>
        </div>
        <span class="doc-status ${document.uploaded ? "is-uploaded" : "is-ready"}">${document.uploaded ? "Uploaded" : "Ready to upload"}</span>
      </div>
      <div class="summary-box">
        <strong>Why this matters</strong>
        <span class="panel-hint">${document.note}</span>
      </div>
      <div class="doc-upload-actions">
        <div>
          <span class="field-help">Accepted for this prototype: PDF, JPG, or PNG</span>
          ${
            document.fileName
              ? `<div class="panel-hint" style="margin-top: 6px;">Uploaded file: <strong>${escapeHtml(document.fileName)}</strong></div>`
              : ""
          }
        </div>
        <div>
          <label class="doc-upload-button" for="file-${document.id}">Choose file</label>
          <input class="hidden-input" id="file-${document.id}" type="file" data-document-input data-document-id="${document.id}" />
        </div>
      </div>
    </article>
  `;
}

function renderAppointmentScreen() {
  const appointment = state.application.appointment;
  const selectedOffice = state.appointmentSlots.find((office) => office.id === state.selectedOfficeId) || null;
  const selectedSlot = state.selectedSlotKey
    ? (() => {
        const [date, time] = state.selectedSlotKey.split("|");
        return { date, time };
      })()
    : null;

  return `
    <section class="appointment-grid">
      <div class="appointment-main">
        <article class="panel">
          <span class="eyebrow">Appointment booking</span>
          <h2 class="panel-title">Choose a slot only after the essentials are ready.</h2>
          <p>The booking step stays connected to document readiness and application status, so the user knows what to bring and what happens after confirming.</p>
          <div class="field-grid" style="margin-top: 20px;">
            <div class="field">
              <label for="appointment-city">Appointment city</label>
              <select id="appointment-city" data-appointment-city>
                ${[appointment.city || state.user.city, "Bengaluru", "Delhi", "Mumbai"]
                  .filter((value, index, items) => value && items.indexOf(value) === index)
                  .map((city) => `<option value="${city}" ${city === appointment.city ? "selected" : ""}>${city}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="slots-list" style="margin-top: 20px;">
            ${
              state.appointmentSlots.length
                ? state.appointmentSlots.map((office) => renderOfficeCard(office)).join("")
                : `<article class="appointment-card"><strong>No slots loaded yet</strong><p>Pick a supported city to view the available offices and time windows in this prototype.</p></article>`
            }
          </div>
          <div class="form-footer">
            <div class="panel-hint">Selected office: ${selectedOffice ? selectedOffice.office : "None yet"}${selectedSlot ? `, ${formatDate(selectedSlot.date)} at ${selectedSlot.time}` : ""}</div>
            <div class="auth-actions">
              <button class="button" data-action="book-appointment" ${selectedOffice && selectedSlot ? "" : "disabled"}>Book selected slot</button>
            </div>
          </div>
        </article>
      </div>

      <aside class="appointment-aside">
        <article class="progress-card">
          <h3 class="mini-title">Booking summary</h3>
          <div class="summary-row" style="margin-top: 16px;">
            <span>Documents complete</span>
            <strong>${requiredDocumentsUploaded() ? "Yes" : "Not yet"}</strong>
          </div>
          <div class="summary-row">
            <span>Booked office</span>
            <strong>${appointment.office || "Not booked"}</strong>
          </div>
          <div class="summary-row">
            <span>Booked slot</span>
            <strong>${appointment.date ? `${formatDate(appointment.date)} at ${appointment.time}` : "Not booked"}</strong>
          </div>
          <div class="auth-actions" style="margin-top: 18px;">
            <button class="button" data-action="submit-application" ${appointment.time ? "" : "disabled"}>Submit final application</button>
            <button class="button-secondary" data-action="open-export-application">Preview summary</button>
          </div>
        </article>
        <article class="panel">
          <h3 class="mini-title">Bring these on appointment day</h3>
          <ul class="guidance-list">
            <li>Original versions of the proofs uploaded in the previous step.</li>
            <li>A note of your application ID and appointment confirmation ID.</li>
            <li>Any supporting educational or employment proof if the officer asks for context.</li>
          </ul>
        </article>
      </aside>
    </section>
  `;
}

function renderOfficeCard(office) {
  const isSelected = state.selectedOfficeId === office.id;

  return `
    <article class="appointment-card ${isSelected ? "is-selected" : ""}">
      <div class="status-row">
        <div>
          <strong>${office.office}</strong>
          <p>${office.address}</p>
        </div>
        <button class="button-secondary" data-action="select-office" data-office-id="${office.id}">${isSelected ? "Selected" : "Choose office"}</button>
      </div>
      <div class="slot-group">
        ${office.slots
          .map((slot) => {
            const slotKey = `${slot.date}|${slot.time}`;
            const active = state.selectedOfficeId === office.id && state.selectedSlotKey === slotKey;
            return `
              <button class="slot-button ${active ? "is-selected" : ""}" data-action="select-slot" data-office-id="${office.id}" data-slot-date="${slot.date}" data-slot-time="${slot.time}">
                ${formatDate(slot.date)}<br />${slot.time}
              </button>
            `;
          })
          .join("")}
      </div>
    </article>
  `;
}

function renderConfirmationScreen() {
  const appointment = state.application.appointment;

  return `
    <section class="confirmation-grid">
      <div class="confirmation-main">
        <article class="confirmation-card">
          <span class="confirmation-banner">Application submitted successfully</span>
          <h2 class="panel-title" style="margin-top: 18px;">Your passport application is now saved, submitted, and easy to retrieve.</h2>
          <p>
            The confirmation screen reinforces confidence with a clear ID, appointment details, export options, and the reassurance that everything remains available in the dashboard.
          </p>
          <ul class="confirmation-list">
            <li><strong>Application ID:</strong> ${state.application.id}</li>
            <li><strong>Appointment:</strong> ${appointment.office}, ${formatDate(appointment.date)} at ${appointment.time}</li>
            <li><strong>Confirmation ID:</strong> ${appointment.confirmationId}</li>
            <li><strong>Email receipt:</strong> ${state.application.confirmation.receiptSentTo}</li>
          </ul>
          <div class="hero-actions">
            <button class="button" data-action="copy-application-id">Copy application ID</button>
            <button class="button-secondary" data-action="open-export-receipt">Open appointment receipt</button>
            <button class="button-ghost" data-route="dashboard">Back to dashboard</button>
          </div>
        </article>
      </div>

      <aside class="confirmation-aside">
        <article class="timeline-card">
          <h3 class="timeline-heading">What happens next</h3>
          <ul class="timeline-list">
            <li>You can revisit the dashboard anytime to view status and records.</li>
            <li>The print-friendly summary and receipt remain available for download or PDF saving.</li>
            <li>Users do not need to wonder whether the system captured their progress, because the same record is visible across every step.</li>
          </ul>
        </article>
        <article class="panel">
          <h3 class="mini-title">Confidence boosters in this redesign</h3>
          <ul class="guidance-list">
            <li>Clear success state with one primary message and no hidden next steps.</li>
            <li>Application ID is easy to copy and share for support or follow-up.</li>
            <li>Receipt access is attached to the confirmation, not buried in another page.</li>
          </ul>
        </article>
      </aside>
    </section>
  `;
}

function validateStep(stepIndex) {
  const step = FORM_STEPS[stepIndex];
  const values = state.application.form[step.id];
  const nextErrors = {};

  step.fields.forEach((field) => {
    if (!field.required) {
      return;
    }

    const value = String(values[field.key] || "").trim();
    if (!value) {
      nextErrors[`${step.id}.${field.key}`] = `${field.label} is required before you continue.`;
      return;
    }

    if (field.type === "email" && !value.includes("@")) {
      nextErrors[`${step.id}.${field.key}`] = "Enter a valid email address.";
    }

    if ((field.key === "mobile" || field.key === "phone") && value.replace(/\D/g, "").length < 10) {
      nextErrors[`${step.id}.${field.key}`] = `${field.label} should include at least 10 digits.`;
    }
  });

  state.formErrors = {
    ...Object.fromEntries(Object.entries(state.formErrors).filter(([key]) => !key.startsWith(`${step.id}.`))),
    ...nextErrors,
  };

  return Object.keys(nextErrors).length === 0;
}

function updateFormValue(group, field, value) {
  state.application.form[group][field] = value;
  delete state.formErrors[`${group}.${field}`];
}

function syncAppointmentSelection() {
  if (!state.application) {
    state.selectedOfficeId = "";
    state.selectedSlotKey = "";
    return;
  }

  const appointment = state.application.appointment;
  if (appointment.office) {
    const officeMatch = state.appointmentSlots.find((office) => office.office === appointment.office);
    if (officeMatch) {
      state.selectedOfficeId = officeMatch.id;
    }
  }

  if (appointment.date && appointment.time) {
    state.selectedSlotKey = `${appointment.date}|${appointment.time}`;
  }
}

function scheduleDraftSave() {
  if (!isAuthenticated()) {
    return;
  }

  state.syncStatus = "saving";
  updateSyncUI();

  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(async () => {
    try {
      const payload = await api("/api/application", {
        method: "PATCH",
        body: {
          onboarding: state.application.onboarding,
          form: state.application.form,
        },
      });
      state.user = payload.user;
      state.application = payload.application;
      state.syncStatus = "saved";
      state.syncMessage = payload.message;
      updateSyncUI();
    } catch (error) {
      state.syncStatus = "error";
      updateSyncUI();
      setToast(error.message, "error");
    }
  }, 650);
}

async function flushDraftSave() {
  if (!isAuthenticated()) {
    return;
  }

  window.clearTimeout(saveTimer);
  state.syncStatus = "saving";
  updateSyncUI();

  const payload = await api("/api/application", {
    method: "PATCH",
    body: {
      onboarding: state.application.onboarding,
      form: state.application.form,
    },
  });

  state.user = payload.user;
  state.application = payload.application;
  state.syncStatus = "saved";
  state.syncMessage = payload.message;
  updateSyncUI();
}

async function bootstrap() {
  state.isLoading = true;
  render();

  if (state.authToken) {
    try {
      await refreshDashboard();
    } catch (error) {
      clearSession();
      setToast(error.message, "error");
    }
  }

  await handleRouteChange();
}

async function refreshDashboard() {
  const payload = await api("/api/dashboard");
  state.user = payload.user;
  state.application = payload.application;
  state.checkpoints = payload.checkpoints;
  syncAppointmentSelection();
}

async function handleRouteChange() {
  state.route = normalizeRoute(window.location.hash);

  if (!PUBLIC_ROUTES.has(state.route) && !isAuthenticated()) {
    state.isLoading = false;
    setRoute("login");
    return;
  }

  if (state.route === "appointment" && isAuthenticated()) {
    await ensureSlotsLoaded(state.application.appointment.city || state.user.city);
  }

  if (state.route === "dashboard" && isAuthenticated()) {
    try {
      await refreshDashboard();
    } catch (error) {
      setToast(error.message, "error");
    }
  }

  if (state.route === "confirmation" && isAuthenticated() && state.application.status !== "submitted") {
    setRoute("appointment");
    return;
  }

  state.isLoading = false;
  window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  render();
}

async function ensureSlotsLoaded(city) {
  if (!city) {
    return;
  }

  const payload = await api(`/api/appointments/slots?city=${encodeURIComponent(city)}`);
  state.appointmentSlots = payload.offices;
  syncAppointmentSelection();
}

async function handleEmailLogin(form) {
  const formData = new FormData(form);
  state.authDraft.email = String(formData.get("email") || "");
  state.authDraft.password = String(formData.get("password") || "");

  const payload = await api("/api/auth/login", {
    method: "POST",
    body: {
      email: state.authDraft.email,
      password: state.authDraft.password,
    },
  });

  setSession(payload);
  setToast("Logged in successfully.", "success");
  await refreshDashboard();
  setRoute(state.application.completion <= 20 ? "intro" : "dashboard");
}

async function handleSignup(form) {
  const formData = new FormData(form);
  state.authDraft.signupFullName = String(formData.get("fullName") || "");
  state.authDraft.signupDob = String(formData.get("dob") || "");
  state.authDraft.signupCity = String(formData.get("city") || "");
  state.authDraft.signupMobile = String(formData.get("mobile") || "");
  state.authDraft.signupEmail = String(formData.get("email") || "");
  state.authDraft.signupPassword = String(formData.get("password") || "");

  const payload = await api("/api/auth/signup", {
    method: "POST",
    body: {
      fullName: state.authDraft.signupFullName,
      dob: state.authDraft.signupDob,
      city: state.authDraft.signupCity,
      mobile: state.authDraft.signupMobile,
      email: state.authDraft.signupEmail,
      password: state.authDraft.signupPassword,
    },
  });

  setSession(payload);
  setToast("Account created. Your draft is ready.", "success");
  setRoute("intro");
}

async function handleOtpRequest(form) {
  const formData = new FormData(form);
  state.authDraft.mobile = String(formData.get("mobile") || "");

  const payload = await api("/api/auth/otp/request", {
    method: "POST",
    body: {
      mobile: state.authDraft.mobile,
    },
  });

  state.otpRequested = true;
  state.demoOtp = payload.demoCode;
  setToast("Demo OTP generated. Enter the code shown below.", "success");
  render();
}

async function handleOtpVerify(form) {
  const formData = new FormData(form);
  state.authDraft.otpCode = String(formData.get("otpCode") || "");

  const payload = await api("/api/auth/otp/verify", {
    method: "POST",
    body: {
      mobile: state.authDraft.mobile,
      otpCode: state.authDraft.otpCode,
    },
  });

  setSession(payload);
  setToast("Mobile verified successfully.", "success");
  await refreshDashboard();
  setRoute(state.application.completion <= 20 ? "intro" : "dashboard");
}

async function handleOnboardingSubmit(form) {
  const formData = new FormData(form);
  state.application.onboarding.fullName = String(formData.get("fullName") || "");
  state.application.onboarding.dob = String(formData.get("dob") || "");
  state.application.onboarding.city = String(formData.get("city") || "");
  state.application.onboarding.passportType = String(formData.get("passportType") || "Fresh Passport");

  await flushDraftSave();
  setToast("Application intro completed. Draft saved.", "success");
  state.activeFormStep = 0;
  setRoute("form");
}

async function uploadDocument(documentId, file) {
  if (!file) {
    return;
  }

  const payload = await api("/api/documents", {
    method: "PATCH",
    body: {
      documentId,
      fileName: file.name,
    },
  });

  state.application = payload.application;
  state.syncStatus = "saved";
  render();
  setToast(payload.message, "success");
}

async function handleBookAppointment() {
  if (!state.selectedOfficeId || !state.selectedSlotKey) {
    setToast("Choose an office and slot first.", "error");
    return;
  }

  const office = state.appointmentSlots.find((item) => item.id === state.selectedOfficeId);
  const [date, time] = state.selectedSlotKey.split("|");

  if (!office || !date || !time) {
    setToast("The chosen slot could not be read. Please select it again.", "error");
    return;
  }

  const payload = await api("/api/appointments/book", {
    method: "POST",
    body: {
      city: state.application.appointment.city,
      office: office.office,
      date,
      time,
    },
  });

  state.application = payload.application;
  render();
  setToast("Appointment booked. You can submit the application now.", "success");
}

async function handleSubmitApplication() {
  if (!requiredDocumentsUploaded()) {
    setToast("Upload the required proofs before submission.", "error");
    return;
  }

  if (!state.application.appointment.time) {
    setToast("Book an appointment before submission.", "error");
    return;
  }

  const payload = await api("/api/application/submit", {
    method: "POST",
  });

  state.application = payload.application;
  await refreshDashboard();
  setToast("Application submitted successfully.", "success");
  setRoute("confirmation");
}

function openExport(type) {
  const target = `/api/export/${type}?token=${encodeURIComponent(state.authToken)}`;
  window.open(target, "_blank", "noopener,noreferrer");
}

function copyApplicationId() {
  const applicationId = state.application?.id;
  if (!applicationId) {
    return;
  }

  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(applicationId).then(
      () => setToast("Application ID copied.", "success"),
      () => setToast(`Application ID: ${applicationId}`, "info"),
    );
    return;
  }

  setToast(`Application ID: ${applicationId}`, "info");
}

app.addEventListener("click", async (event) => {
  const target = event.target.closest("[data-route], [data-action]");

  if (!target) {
    return;
  }

  if (target.dataset.route) {
    setRoute(target.dataset.route);
    return;
  }

  const action = target.dataset.action;

  try {
    if (action === "start-flow") {
      setRoute(isAuthenticated() ? (state.application.completion <= 20 ? "intro" : "dashboard") : "login");
      return;
    }

    if (action === "logout") {
      clearSession();
      setToast("Logged out.", "success");
      setRoute("home");
      return;
    }

    if (action === "switch-auth") {
      state.authView = target.dataset.authView;
      state.otpRequested = false;
      state.demoOtp = "";
      render();
      return;
    }

    if (action === "fill-demo-email") {
      state.authView = "email";
      state.authDraft.email = "hire-me@anshumat.org";
      state.authDraft.password = "HireMe@2025!";
      render();
      return;
    }

    if (action === "fill-demo-mobile") {
      state.authView = "otp";
      state.authDraft.mobile = "+91 98765 43210";
      state.authDraft.otpCode = "2025";
      state.otpRequested = true;
      state.demoOtp = "2025";
      render();
      return;
    }

    if (action === "jump-step") {
      state.activeFormStep = Number(target.dataset.stepIndex || "0");
      render();
      return;
    }

    if (action === "form-prev") {
      state.activeFormStep = Math.max(0, state.activeFormStep - 1);
      render();
      return;
    }

    if (action === "form-next") {
      if (!validateStep(state.activeFormStep)) {
        render();
        return;
      }

      await flushDraftSave();

      if (state.activeFormStep === FORM_STEPS.length - 1) {
        setRoute("documents");
      } else {
        state.activeFormStep += 1;
        render();
      }
      return;
    }

    if (action === "documents-next") {
      if (!requiredDocumentsUploaded()) {
        setToast("Upload all required documents before moving to booking.", "error");
        return;
      }

      setRoute("appointment");
      return;
    }

    if (action === "select-office") {
      state.selectedOfficeId = target.dataset.officeId;
      state.selectedSlotKey = "";
      render();
      return;
    }

    if (action === "select-slot") {
      state.selectedOfficeId = target.dataset.officeId;
      state.selectedSlotKey = `${target.dataset.slotDate}|${target.dataset.slotTime}`;
      render();
      return;
    }

    if (action === "book-appointment") {
      await handleBookAppointment();
      return;
    }

    if (action === "submit-application") {
      await handleSubmitApplication();
      return;
    }

    if (action === "open-export-application") {
      openExport("application");
      return;
    }

    if (action === "open-export-receipt") {
      openExport("receipt");
      return;
    }

    if (action === "copy-application-id") {
      copyApplicationId();
    }
  } catch (error) {
    setToast(error.message, "error");
  }
});

app.addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = event.target;

  try {
    if (form.id === "email-login-form") {
      await handleEmailLogin(form);
      return;
    }

    if (form.id === "otp-request-form") {
      await handleOtpRequest(form);
      return;
    }

    if (form.id === "otp-verify-form") {
      await handleOtpVerify(form);
      return;
    }

    if (form.id === "signup-form") {
      await handleSignup(form);
      return;
    }

    if (form.id === "onboarding-form") {
      await handleOnboardingSubmit(form);
    }
  } catch (error) {
    setToast(error.message, "error");
  }
});

app.addEventListener("input", (event) => {
  const target = event.target;

  if (target.closest("#email-login-form")) {
    state.authDraft[target.name] = target.value;
    return;
  }

  if (target.closest("#otp-request-form")) {
    state.authDraft.mobile = target.value;
    return;
  }

  if (target.closest("#otp-verify-form")) {
    state.authDraft.otpCode = target.value;
    return;
  }

  if (target.closest("#signup-form")) {
    const keyMap = {
      fullName: "signupFullName",
      dob: "signupDob",
      city: "signupCity",
      email: "signupEmail",
      mobile: "signupMobile",
      password: "signupPassword",
    };
    state.authDraft[keyMap[target.name]] = target.value;
    return;
  }

  if (target.dataset.formGroup && target.dataset.formField) {
    updateFormValue(target.dataset.formGroup, target.dataset.formField, target.value);
    scheduleDraftSave();
  }
});

app.addEventListener("change", async (event) => {
  const target = event.target;

  try {
    if (target.dataset.documentInput) {
      const file = target.files?.[0];
      await uploadDocument(target.dataset.documentId, file);
      return;
    }

    if (target.dataset.appointmentCity) {
      state.application.appointment.city = target.value;
      state.selectedOfficeId = "";
      state.selectedSlotKey = "";
      await ensureSlotsLoaded(target.value);
      render();
    }
  } catch (error) {
    setToast(error.message, "error");
  }
});

window.addEventListener("hashchange", () => {
  handleRouteChange().catch((error) => {
    setToast(error.message, "error");
  });
});

bootstrap();

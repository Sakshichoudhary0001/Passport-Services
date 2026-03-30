const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
const { URL } = require("node:url");

const {
  getApplicationByUserId,
  getSlotsByCity,
  getUserByEmail,
  getUserById,
  getUserByMobile,
  readDb,
  resetDb,
  updateUserAndApplication,
  writeDb,
} = require("./lib/store");

const PORT = Number(process.env.PORT || 3000);
const FRONTEND_DIR = path.join(__dirname, "..", "frontend");

const sessions = new Map();

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
  });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, body, contentType = "text/plain; charset=utf-8") {
  res.writeHead(statusCode, {
    "Content-Type": contentType,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";

    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error("Request body too large."));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (!raw) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(raw));
      } catch (_error) {
        reject(new Error("Invalid JSON body."));
      }
    });

    req.on("error", reject);
  });
}

function getSessionUser(req, url) {
  const authHeader = req.headers.authorization || "";
  const headerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  const queryToken = url?.searchParams.get("token") || "";
  const token = headerToken || queryToken;

  if (!token || !sessions.has(token)) {
    return null;
  }

  return getUserById(sessions.get(token));
}

function computeCompletion(application) {
  const checks = [
    application.onboarding.fullName,
    application.onboarding.dob,
    application.onboarding.city,
    application.form.personal.firstName,
    application.form.personal.lastName,
    application.form.personal.gender,
    application.form.personal.placeOfBirth,
    application.form.contact.mobile,
    application.form.contact.addressLine1,
    application.form.contact.city,
    application.form.contact.postalCode,
    application.form.travel.applicationReason,
    application.form.emergency.contactName,
    application.form.emergency.phone,
    application.documents.filter((doc) => doc.required).every((doc) => doc.uploaded),
    application.appointment.office,
    application.appointment.date,
    application.appointment.time,
  ];

  const completeCount = checks.filter(Boolean).length;
  return Math.max(8, Math.round((completeCount / checks.length) * 100));
}

function formatApplication(user, application) {
  return {
    user: {
      id: user.id,
      email: user.email,
      mobile: user.mobile,
      name: user.name,
      dob: user.dob,
      city: user.city,
      isFirstTimeApplicant: user.isFirstTimeApplicant,
    },
    application,
  };
}

function createApplicationForUser(user) {
  const applicationId = `PS-${new Date().getFullYear()}-${Math.floor(Math.random() * 9000 + 1000)}`;

  return {
    id: applicationId,
    userId: user.id,
    status: "draft",
    submittedAt: null,
    lastSavedAt: new Date().toISOString(),
    completion: 12,
    onboarding: {
      fullName: user.name,
      dob: user.dob,
      city: user.city,
      passportType: "Fresh Passport",
      timeEstimate: "18-22 minutes",
      keyDocs: ["Identity proof", "Date of birth proof", "Address proof"],
    },
    form: {
      personal: {
        firstName: user.name.split(" ")[0] || "",
        lastName: user.name.split(" ").slice(1).join(" "),
        gender: "",
        placeOfBirth: "",
        nationality: "Indian",
      },
      contact: {
        email: user.email,
        mobile: user.mobile,
        addressLine1: "",
        addressLine2: "",
        city: user.city,
        postalCode: "",
        state: "",
      },
      travel: {
        passportBooklet: "36 pages",
        applicationReason: "",
        policeVerificationCity: user.city,
        urgency: "Within 30 days",
      },
      emergency: {
        contactName: "",
        relationship: "",
        phone: "",
      },
    },
    documents: [
      {
        id: "doc-aadhaar",
        label: "Identity proof",
        description: "Aadhaar card, voter ID, or school ID",
        required: true,
        uploaded: false,
        fileName: "",
        note: "Use a clear image where name and number are readable.",
      },
      {
        id: "doc-birth",
        label: "Date of birth proof",
        description: "Birth certificate, PAN, or school leaving certificate",
        required: true,
        uploaded: false,
        fileName: "",
        note: "The name should match the application exactly.",
      },
      {
        id: "doc-address",
        label: "Current address proof",
        description: "Bank statement, utility bill, or rental agreement",
        required: true,
        uploaded: false,
        fileName: "",
        note: "The address should match your current residence.",
      },
    ],
    appointment: {
      city: user.city,
      office: "",
      date: "",
      time: "",
      confirmationId: "",
    },
    confirmation: {
      applicationId,
      receiptSentTo: user.email,
    },
  };
}

function renderExportDocument(title, user, application, type) {
  const heading = type === "receipt" ? "Appointment Receipt" : "Application Summary";
  const details = [
    `Application ID: ${application.id}`,
    `Applicant: ${user.name}`,
    `Passport type: ${application.onboarding.passportType}`,
    `City: ${application.onboarding.city}`,
    `Status: ${application.status}`,
    application.appointment.office ? `Appointment office: ${application.appointment.office}` : null,
    application.appointment.date ? `Appointment date: ${application.appointment.date}` : null,
    application.appointment.time ? `Appointment time: ${application.appointment.time}` : null,
  ]
    .filter(Boolean)
    .map((line) => `<li>${line}</li>`)
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: Georgia, serif; padding: 40px; background: #f8f3ea; color: #132238; }
    .sheet { max-width: 760px; margin: 0 auto; background: white; border-radius: 24px; padding: 40px; box-shadow: 0 24px 60px rgba(19,34,56,.12); }
    h1 { margin-bottom: 8px; }
    p, li { font-size: 16px; line-height: 1.6; }
    .badge { display: inline-block; padding: 6px 12px; border-radius: 999px; background: #e8f4ef; color: #146356; font-size: 13px; font-weight: bold; }
    @media print { body { background: white; padding: 0; } .sheet { box-shadow: none; border-radius: 0; } }
  </style>
</head>
<body>
  <main class="sheet">
    <span class="badge">${heading}</span>
    <h1>${heading}</h1>
    <p>This document was generated from the Passport Services prototype. Use your browser's print dialog to save it as a PDF.</p>
    <ul>${details}</ul>
    <p>Confirmation email: ${application.confirmation.receiptSentTo}</p>
    <p>Generated on: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
  </main>
</body>
</html>`;
}

function sanitizePath(urlPath) {
  const normalized = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
  return normalized === path.sep ? "index.html" : normalized.replace(/^[/\\]/, "") || "index.html";
}

function serveStatic(res, pathname) {
  const safeRelativePath = sanitizePath(pathname === "/" ? "/index.html" : pathname);
  const filePath = path.join(FRONTEND_DIR, safeRelativePath);

  if (!filePath.startsWith(FRONTEND_DIR)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    const fallbackPath = path.join(FRONTEND_DIR, "index.html");
    sendText(res, 200, fs.readFileSync(fallbackPath), mimeTypes[".html"]);
    return;
  }

  const extension = path.extname(filePath).toLowerCase();
  sendText(res, 200, fs.readFileSync(filePath), mimeTypes[extension] || "application/octet-stream");
}

async function handleApi(req, res, url) {
  if (req.method === "OPTIONS") {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/dev/reset") {
    resetDb();
    sessions.clear();
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/login") {
    const body = await readBody(req);
    const user = getUserByEmail(body.email);

    if (!user || user.password !== body.password) {
      sendJson(res, 401, {
        error: "The email or password does not match our demo records.",
      });
      return;
    }

    const token = crypto.randomUUID();
    sessions.set(token, user.id);

    sendJson(res, 200, {
      token,
      ...formatApplication(user, getApplicationByUserId(user.id)),
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/signup") {
    const body = await readBody(req);
    const db = readDb();

    if (getUserByEmail(body.email)) {
      sendJson(res, 409, {
        error: "An account with this email already exists.",
      });
      return;
    }

    const user = {
      id: crypto.randomUUID(),
      email: body.email,
      password: body.password,
      mobile: body.mobile,
      otpCode: "2026",
      name: body.fullName,
      dob: body.dob,
      city: body.city,
      isFirstTimeApplicant: true,
    };

    const application = createApplicationForUser(user);
    db.users.push(user);
    db.applications.push(application);
    writeDb(db);

    const token = crypto.randomUUID();
    sessions.set(token, user.id);

    sendJson(res, 200, {
      token,
      ...formatApplication(user, application),
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/otp/request") {
    const body = await readBody(req);
    const user = getUserByMobile(body.mobile);

    if (!user) {
      sendJson(res, 404, {
        error: "We could not find this mobile number in the prototype data.",
      });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      demoCode: user.otpCode,
      message: "A demo OTP has been generated for this prototype.",
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/otp/verify") {
    const body = await readBody(req);
    const user = getUserByMobile(body.mobile);

    if (!user || user.otpCode !== body.otpCode) {
      sendJson(res, 401, {
        error: "That OTP is incorrect. Use the demo code shown on screen.",
      });
      return;
    }

    const token = crypto.randomUUID();
    sessions.set(token, user.id);

    sendJson(res, 200, {
      token,
      ...formatApplication(user, getApplicationByUserId(user.id)),
    });
    return;
  }

  const user = getSessionUser(req, url);

  if (!user) {
    sendJson(res, 401, { error: "Your session has expired. Please log in again." });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/dashboard") {
    const application = getApplicationByUserId(user.id);
    sendJson(res, 200, {
      ...formatApplication(user, application),
      checkpoints: [
        { step: "Account ready", done: true },
        { step: "Application form", done: application.completion >= 45 },
        { step: "Documents uploaded", done: application.documents.filter((doc) => doc.required).every((doc) => doc.uploaded) },
        { step: "Appointment booked", done: Boolean(application.appointment.time) },
        { step: "Application submitted", done: application.status === "submitted" },
      ],
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/application") {
    const application = getApplicationByUserId(user.id);
    sendJson(res, 200, formatApplication(user, application));
    return;
  }

  if (req.method === "PATCH" && url.pathname === "/api/application") {
    const body = await readBody(req);
    const { user: nextUser, application } = updateUserAndApplication(user.id, (currentUser, currentApplication) => {
      if (body.onboarding) {
        currentApplication.onboarding = {
          ...currentApplication.onboarding,
          ...body.onboarding,
        };
        currentUser.name = body.onboarding.fullName || currentUser.name;
        currentUser.dob = body.onboarding.dob || currentUser.dob;
        currentUser.city = body.onboarding.city || currentUser.city;
      }

      if (body.form) {
        currentApplication.form = {
          ...currentApplication.form,
          personal: {
            ...currentApplication.form.personal,
            ...(body.form.personal || {}),
          },
          contact: {
            ...currentApplication.form.contact,
            ...(body.form.contact || {}),
          },
          travel: {
            ...currentApplication.form.travel,
            ...(body.form.travel || {}),
          },
          emergency: {
            ...currentApplication.form.emergency,
            ...(body.form.emergency || {}),
          },
        };
      }

      currentApplication.lastSavedAt = new Date().toISOString();
      currentApplication.completion = computeCompletion(currentApplication);

      return {
        user: currentUser,
        application: currentApplication,
      };
    });

    sendJson(res, 200, {
      message: "Application draft saved.",
      ...formatApplication(nextUser, application),
    });
    return;
  }

  if (req.method === "PATCH" && url.pathname === "/api/documents") {
    const body = await readBody(req);
    const { application } = updateUserAndApplication(user.id, (_currentUser, currentApplication) => {
      currentApplication.documents = currentApplication.documents.map((document) => {
        if (document.id !== body.documentId) {
          return document;
        }

        return {
          ...document,
          uploaded: true,
          fileName: body.fileName || "uploaded-file.pdf",
        };
      });
      currentApplication.lastSavedAt = new Date().toISOString();
      currentApplication.completion = computeCompletion(currentApplication);

      return {
        application: currentApplication,
      };
    });

    sendJson(res, 200, {
      message: "Document uploaded successfully.",
      application,
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/appointments/slots") {
    const city = url.searchParams.get("city") || user.city;
    sendJson(res, 200, {
      city,
      offices: getSlotsByCity(city),
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/appointments/book") {
    const body = await readBody(req);
    const { application } = updateUserAndApplication(user.id, (_currentUser, currentApplication) => {
      currentApplication.appointment = {
        city: body.city,
        office: body.office,
        date: body.date,
        time: body.time,
        confirmationId: `APT-${Math.floor(Math.random() * 9000 + 1000)}`,
      };
      currentApplication.lastSavedAt = new Date().toISOString();
      currentApplication.completion = computeCompletion(currentApplication);

      return {
        application: currentApplication,
      };
    });

    sendJson(res, 200, {
      message: "Appointment booked.",
      application,
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/application/submit") {
    const { application } = updateUserAndApplication(user.id, (_currentUser, currentApplication) => {
      currentApplication.status = "submitted";
      currentApplication.submittedAt = new Date().toISOString();
      currentApplication.lastSavedAt = new Date().toISOString();
      currentApplication.completion = 100;

      return {
        application: currentApplication,
      };
    });

    sendJson(res, 200, {
      message: "Application submitted.",
      application,
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/export/application") {
    const application = getApplicationByUserId(user.id);
    const body = renderExportDocument("Passport Application Summary", user, application, "application");
    sendText(res, 200, body, "text/html; charset=utf-8");
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/export/receipt") {
    const application = getApplicationByUserId(user.id);
    const body = renderExportDocument("Passport Appointment Receipt", user, application, "receipt");
    sendText(res, 200, body, "text/html; charset=utf-8");
    return;
  }

  sendJson(res, 404, { error: "Route not found." });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }

    serveStatic(res, url.pathname);
  } catch (error) {
    sendJson(res, 500, {
      error: error.message || "Something went wrong.",
    });
  }
});

server.listen(PORT, () => {
  console.log(`Passport Services prototype running at http://localhost:${PORT}`);
});

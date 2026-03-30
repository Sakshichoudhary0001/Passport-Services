const crypto = require("node:crypto");

const REQUIRED_FIELDS = [
  ["onboarding", "fullName", "Full name"],
  ["onboarding", "dob", "Date of birth"],
  ["onboarding", "city", "City"],
  ["form", "personal", "firstName", "First name"],
  ["form", "personal", "lastName", "Last name"],
  ["form", "personal", "gender", "Gender"],
  ["form", "personal", "placeOfBirth", "Place of birth"],
  ["form", "contact", "email", "Email address"],
  ["form", "contact", "mobile", "Mobile number"],
  ["form", "contact", "addressLine1", "Current address"],
  ["form", "contact", "city", "City"],
  ["form", "contact", "state", "State"],
  ["form", "contact", "postalCode", "Postal code"],
  ["form", "travel", "passportBooklet", "Booklet type"],
  ["form", "travel", "applicationReason", "Reason for application"],
  ["form", "travel", "policeVerificationCity", "Police verification city"],
  ["form", "travel", "urgency", "Urgency"],
  ["form", "emergency", "contactName", "Emergency contact name"],
  ["form", "emergency", "relationship", "Relationship"],
  ["form", "emergency", "phone", "Emergency contact phone"],
];

function nowIso() {
  return new Date().toISOString();
}

function ensureDocument(document) {
  return {
    uploaded: false,
    fileName: "",
    storedFileName: "",
    contentType: "",
    size: 0,
    uploadedAt: null,
    ...document,
  };
}

function recordActivity(application, type, message, meta = {}) {
  const entry = {
    id: crypto.randomUUID(),
    type,
    message,
    meta,
    createdAt: nowIso(),
  };

  const current = Array.isArray(application.activity) ? application.activity : [];
  application.activity = [entry, ...current].slice(0, 25);
}

function ensureApplicationShape(application) {
  const nextApplication = {
    activity: [],
    status: "draft",
    submittedAt: null,
    lastSavedAt: null,
    completion: 0,
    onboarding: {
      fullName: "",
      dob: "",
      city: "",
      passportType: "Fresh Passport",
      timeEstimate: "18-22 minutes",
      keyDocs: ["Identity proof", "Date of birth proof", "Address proof"],
    },
    form: {
      personal: {
        firstName: "",
        lastName: "",
        gender: "",
        placeOfBirth: "",
        nationality: "Indian",
      },
      contact: {
        email: "",
        mobile: "",
        addressLine1: "",
        addressLine2: "",
        city: "",
        postalCode: "",
        state: "",
      },
      travel: {
        passportBooklet: "36 pages",
        applicationReason: "",
        policeVerificationCity: "",
        urgency: "Within 30 days",
      },
      emergency: {
        contactName: "",
        relationship: "",
        phone: "",
      },
    },
    documents: [],
    appointment: {
      city: "",
      office: "",
      date: "",
      time: "",
      confirmationId: "",
    },
    confirmation: {
      applicationId: application.id,
      receiptSentTo: "",
    },
    ...application,
  };

  nextApplication.documents = (nextApplication.documents || []).map(ensureDocument);
  nextApplication.activity = Array.isArray(nextApplication.activity) ? nextApplication.activity : [];
  return nextApplication;
}

function getPathValue(target, path) {
  return path.reduce((value, key) => (value && value[key] !== undefined ? value[key] : ""), target);
}

function getBlockingIssues(application) {
  const issues = [];

  REQUIRED_FIELDS.forEach((field) => {
    const label = field[field.length - 1];
    const path = field.slice(0, -1);
    const value = String(getPathValue(application, path) || "").trim();
    if (!value) {
      issues.push({
        area: path[0],
        field: path.slice(1).join("."),
        message: `${label} is missing.`,
      });
    }
  });

  application.documents
    .filter((document) => document.required)
    .forEach((document) => {
      if (!document.uploaded) {
        issues.push({
          area: "documents",
          field: document.id,
          message: `${document.label} is still required.`,
        });
      }
    });

  if (!application.appointment.office || !application.appointment.date || !application.appointment.time) {
    issues.push({
      area: "appointment",
      field: "booking",
      message: "Appointment booking is incomplete.",
    });
  }

  return issues;
}

function computeCompletion(application) {
  const formChecks = REQUIRED_FIELDS.map((field) => {
    const value = String(getPathValue(application, field.slice(0, -1)) || "").trim();
    return Boolean(value);
  });
  const requiredDocsDone = application.documents.filter((document) => document.required).every((document) => document.uploaded);
  const bookingDone = Boolean(application.appointment.office && application.appointment.date && application.appointment.time);
  const checks = [...formChecks, requiredDocsDone, bookingDone];
  const completeCount = checks.filter(Boolean).length;

  return Math.max(8, Math.round((completeCount / checks.length) * 100));
}

function createApplicationForUser(user) {
  const applicationId = `PS-${new Date().getFullYear()}-${Math.floor(Math.random() * 9000 + 1000)}`;
  const application = ensureApplicationShape({
    id: applicationId,
    userId: user.id,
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
        note: "Use a clear image where name and number are readable.",
      },
      {
        id: "doc-birth",
        label: "Date of birth proof",
        description: "Birth certificate, PAN, or school leaving certificate",
        required: true,
        note: "The name should match the application exactly.",
      },
      {
        id: "doc-address",
        label: "Current address proof",
        description: "Bank statement, utility bill, or rental agreement",
        required: true,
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
  });

  recordActivity(application, "application-created", "Draft application created.");
  application.completion = computeCompletion(application);
  application.lastSavedAt = nowIso();
  return application;
}

function buildCheckpoints(application) {
  const blockingIssues = getBlockingIssues(application);

  return [
    { step: "Account ready", done: true },
    { step: "Application form", done: blockingIssues.every((issue) => issue.area !== "form" && issue.area !== "onboarding") },
    { step: "Documents uploaded", done: blockingIssues.every((issue) => issue.area !== "documents") },
    { step: "Appointment booked", done: blockingIssues.every((issue) => issue.area !== "appointment") },
    { step: "Application submitted", done: application.status === "submitted" },
  ];
}

module.exports = {
  buildCheckpoints,
  computeCompletion,
  createApplicationForUser,
  ensureApplicationShape,
  getBlockingIssues,
  recordActivity,
};

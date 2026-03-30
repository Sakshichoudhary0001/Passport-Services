const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const seed = require("../data/seed");
const { ensureApplicationShape } = require("./application");

const DB_PATH = path.join(__dirname, "..", "data", "db.json");

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeDb(db) {
  return {
    sessions: Array.isArray(db.sessions) ? db.sessions : [],
    users: Array.isArray(db.users) ? db.users : [],
    applications: Array.isArray(db.applications) ? db.applications.map(ensureApplicationShape) : [],
    slots: db.slots || {},
  };
}

function ensureDbFile() {
  if (!fs.existsSync(DB_PATH)) {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    fs.writeFileSync(DB_PATH, JSON.stringify(normalizeDb(seed), null, 2));
  }
}

function readDb() {
  ensureDbFile();
  const db = normalizeDb(JSON.parse(fs.readFileSync(DB_PATH, "utf8")));
  writeDb(db);
  return db;
}

function writeDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(normalizeDb(db), null, 2));
}

function resetDb() {
  writeDb(clone(seed));
  return readDb();
}

function getUserByEmail(email) {
  const db = readDb();
  return db.users.find((user) => user.email.toLowerCase() === String(email).toLowerCase()) || null;
}

function getUserByMobile(mobile) {
  const db = readDb();
  return db.users.find((user) => user.mobile === mobile) || null;
}

function getUserById(id) {
  const db = readDb();
  return db.users.find((user) => user.id === id) || null;
}

function getApplicationByUserId(userId) {
  const db = readDb();
  return db.applications.find((application) => application.userId === userId) || null;
}

function getSlotsByCity(city) {
  const db = readDb();
  return db.slots[city] || [];
}

function updateUserAndApplication(userId, updater) {
  const db = readDb();
  const userIndex = db.users.findIndex((user) => user.id === userId);
  const applicationIndex = db.applications.findIndex((application) => application.userId === userId);

  if (userIndex === -1 || applicationIndex === -1) {
    throw new Error("User or application not found.");
  }

  const user = db.users[userIndex];
  const application = db.applications[applicationIndex];
  const nextState = updater(clone(user), clone(application), clone(db)) || {};

  if (nextState.user) {
    db.users[userIndex] = nextState.user;
  }

  if (nextState.application) {
    db.applications[applicationIndex] = nextState.application;
  }

  if (nextState.db) {
    writeDb(nextState.db);
    return {
      user: nextState.db.users[userIndex],
      application: nextState.db.applications[applicationIndex],
      db: nextState.db,
    };
  }

  writeDb(db);

  return {
    user: db.users[userIndex],
    application: db.applications[applicationIndex],
    db,
  };
}

function createSession(userId) {
  const db = readDb();
  const token = crypto.randomUUID();
  db.sessions.push({
    token,
    userId,
    createdAt: new Date().toISOString(),
  });
  writeDb(db);
  return token;
}

function getSessionByToken(token) {
  const db = readDb();
  return db.sessions.find((session) => session.token === token) || null;
}

function deleteSession(token) {
  const db = readDb();
  db.sessions = db.sessions.filter((session) => session.token !== token);
  writeDb(db);
}

function clearSessions() {
  const db = readDb();
  db.sessions = [];
  writeDb(db);
}

module.exports = {
  clearSessions,
  createSession,
  deleteSession,
  getApplicationByUserId,
  getSessionByToken,
  getSlotsByCity,
  getUserByEmail,
  getUserById,
  getUserByMobile,
  readDb,
  resetDb,
  updateUserAndApplication,
  writeDb,
};

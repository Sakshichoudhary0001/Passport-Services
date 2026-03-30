const fs = require("node:fs");
const path = require("node:path");

const UPLOAD_ROOT = path.join(__dirname, "..", "uploads");
const MAX_UPLOAD_SIZE = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

function ensureUploadRoot() {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
}

function clearUploads() {
  if (fs.existsSync(UPLOAD_ROOT)) {
    fs.rmSync(UPLOAD_ROOT, { recursive: true, force: true });
  }
}

function sanitizeFileName(fileName) {
  return String(fileName || "document")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-");
}

function extensionFromName(fileName, contentType) {
  const explicitExtension = path.extname(fileName || "");
  if (explicitExtension) {
    return explicitExtension;
  }

  if (contentType === "application/pdf") {
    return ".pdf";
  }

  if (contentType === "image/png") {
    return ".png";
  }

  return ".jpg";
}

function saveDocumentUpload({ userId, documentId, fileName, contentType, contentBase64 }) {
  if (!ALLOWED_TYPES.has(contentType)) {
    throw new Error("Only PDF, JPG, and PNG files are supported.");
  }

  const buffer = Buffer.from(String(contentBase64 || ""), "base64");
  if (!buffer.length) {
    throw new Error("The uploaded file was empty.");
  }

  if (buffer.length > MAX_UPLOAD_SIZE) {
    throw new Error("Files larger than 4 MB are not supported in this demo.");
  }

  ensureUploadRoot();
  const userDirectory = path.join(UPLOAD_ROOT, sanitizeFileName(userId));
  fs.mkdirSync(userDirectory, { recursive: true });

  const sanitizedName = sanitizeFileName(fileName);
  const extension = extensionFromName(sanitizedName, contentType);
  const storedFileName = `${sanitizeFileName(documentId)}-${Date.now()}${extension}`;
  const filePath = path.join(userDirectory, storedFileName);
  fs.writeFileSync(filePath, buffer);

  return {
    storedFileName,
    fileName: sanitizedName || `document${extension}`,
    contentType,
    size: buffer.length,
  };
}

function getDocumentFilePath(userId, storedFileName) {
  if (!storedFileName) {
    return null;
  }

  const filePath = path.join(UPLOAD_ROOT, sanitizeFileName(userId), sanitizeFileName(storedFileName));
  if (!filePath.startsWith(path.join(UPLOAD_ROOT, sanitizeFileName(userId)))) {
    return null;
  }

  return fs.existsSync(filePath) ? filePath : null;
}

module.exports = {
  clearUploads,
  getDocumentFilePath,
  saveDocumentUpload,
};

import { categoryExpectation } from "../../legalFinance/utils/documentRequest.js";

function normalizeExtension(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return "";
  return raw.startsWith(".") ? raw : `.${raw}`;
}

function formatsLabel(allowed) {
  const parts = (Array.isArray(allowed) ? allowed : [])
    .map((item) => String(item || "").replace(/^\./, "").toUpperCase())
    .filter(Boolean);
  return parts.length ? parts.join(", ") : categoryExpectation("").formats;
}

/**
 * @typedef {object} PublicUploadCategory
 * @property {number} itemId
 * @property {string} code
 * @property {string} category
 * @property {"Mandatory" | "Optional"} requirement
 * @property {string} explanation
 * @property {string} formats
 * @property {string} maxSize
 * @property {number} maxBytes
 * @property {string[]} allowedExtensions
 * @property {boolean} outstanding
 * @property {string} existingFile
 */

/**
 * @typedef {object} PublicUploadRequest
 * @property {string} hospitalName
 * @property {string} contactPerson
 * @property {string} reference
 * @property {string} requestedAt
 * @property {string} expiresAt
 * @property {string} status
 * @property {PublicUploadCategory[]} categories
 */

export function mapPublicUploadRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const requirements = Array.isArray(body.requirements) ? body.requirements : null;
  if (!requirements && !(body.hospital_name || body.hospitalName || body.expires_at)) return null;

  const source = requirements || [];
  const categories = source
    .slice()
    .sort((a, b) => Number(a?.display_order ?? 0) - Number(b?.display_order ?? 0))
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const category = String(item.name || item.category || "").trim();
      if (!category || item.item_id == null) return null;
      const expectation = categoryExpectation(category);
      const allowed = Array.isArray(item.allowed_file_types) ? item.allowed_file_types : [];
      const allowedExtensions = allowed.map(normalizeExtension).filter(Boolean);
      const maxMb = Number(item.max_file_size_mb);
      const safeMaxMb = Number.isFinite(maxMb) && maxMb > 0 ? maxMb : 5;
      const status = String(item.status || "").trim().toUpperCase();
      const uploaded = status === "UPLOADED";
      return {
        itemId: Number(item.item_id),
        code: String(item.code || "").trim(),
        category,
        requirement: item.is_required === false ? "Optional" : "Mandatory",
        explanation: String(item.description || item.remarks || expectation.explanation || "").trim(),
        formats: formatsLabel(allowed) || expectation.formats,
        maxSize: `${safeMaxMb} MB`,
        maxBytes: safeMaxMb * 1024 * 1024,
        allowedExtensions: allowedExtensions.length
          ? allowedExtensions
          : [".pdf", ".jpg", ".jpeg", ".png", ".webp"],
        outstanding: !uploaded,
        existingFile: uploaded ? "Already uploaded" : "",
        remarks: String(item.remarks || "").trim(),
      };
    })
    .filter(Boolean);

  return {
    hospitalName: String(body.hospital_name || body.hospitalName || "").trim(),
    contactPerson: String(body.contact_person || body.contactPerson || "").trim(),
    recipientEmail: String(body.email || body.recipient_email || body.recipientEmail || "").trim(),
    reference: String(body.reference || body.request_reference || body.request_id || "").trim(),
    requestedAt: body.requested_at || body.sent_at || body.requestedAt || "",
    expiresAt: body.expires_at || body.expiresAt || "",
    status: String(body.status || "").trim(),
    categories,
  };
}

export function publicUploadFileError(file, requirement) {
  if (!file) return "Choose a file.";
  const name = String(file.name || "").toLowerCase();
  const allowed = requirement?.allowedExtensions?.length
    ? requirement.allowedExtensions
    : [".pdf", ".jpg", ".jpeg", ".png", ".webp"];
  if (!allowed.some((extension) => name.endsWith(extension))) {
    return `Upload a ${requirement?.formats || "PDF, JPG, PNG, or WEBP"} file.`;
  }
  if (!file.size) return "The file is empty.";
  const limit = Number(requirement?.maxBytes) || 5 * 1024 * 1024;
  if (file.size > limit) {
    return `The file must be ${requirement?.maxSize || "5 MB"} or smaller.`;
  }
  return "";
}

export function publicUploadErrorMessage(error) {
  if (error?.code === "network" || error?.code === "timeout" || error?.status === 0) {
    return "We couldn't connect. Check your connection and try again.";
  }
  const detail = String(
    (typeof error?.detail === "string" && error.detail)
    || error?.message
    || "",
  ).trim();
  const usableDetail = detail
    && detail !== "Request failed"
    && detail !== "Sign in again."
    && detail !== "Could not validate credentials"
    ? detail
    : "";

  switch (error?.status) {
    case 400:
      return usableDetail || "This request could not be processed.";
    case 401:
      return usableDetail || "This upload link is invalid or has expired.";
    case 403:
      return usableDetail || "This upload link can no longer be used.";
    case 404:
      return usableDetail || "The document request was not found.";
    case 409:
      return usableDetail || "This request conflicts with the current case state.";
    case 413:
      return usableDetail || "The file is too large.";
    case 422:
      return usableDetail || "The upload did not pass validation.";
    case 429:
      return usableDetail || "Too many uploads for this link. Please wait and try again.";
    case 503:
      return usableDetail || "Document uploads are temporarily unavailable.";
    default:
      break;
  }
  if (error?.status >= 500) {
    return "Something went wrong on the server. Please try again later.";
  }
  return usableDetail || "The upload could not be completed.";
}

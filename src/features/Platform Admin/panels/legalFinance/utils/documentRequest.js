import { CLIENT_UPLOAD_DOCUMENT_TYPES, currentDocuments } from "../../../shared/api/legalCaseModel.js";
import {
  availableUploadOptions,
  clientUploadDocumentCounts,
  isAcceptedDocument,
  isIssueDocument,
} from "./checklistMap.js";

/** Copy for backend CLIENT_UPLOAD categories only. */
const CATEGORY_EXPECTATIONS = {
  "Hospital Registration": {
    requirement: "Mandatory",
    explanation: "Hospital registration certificate issued by the appropriate authority.",
  },
  "Entity Registration": {
    requirement: "Mandatory",
    explanation: "Hospital or entity PAN document.",
  },
  "Authorized Representative": {
    requirement: "Mandatory",
    explanation: "Authorized signatory proof. Relevant doctor registration certificates, where applicable.",
  },
  "Tax / GST Details": {
    requirement: "Mandatory",
    explanation: "Tax or GST registration details required by the document master.",
  },
  "Hospital License": {
    requirement: "Mandatory",
    explanation: "Valid hospital operating license or applicable establishment registration.",
  },
  "Service Agreement": {
    requirement: "Mandatory",
    explanation: "Agreement and data protection terms requested for this hospital.",
  },
};

export const ACCEPTED_DOCUMENT_FORMATS = "PDF, JPG, JPEG, PNG, WEBP";

export const UPLOAD_RULES = [
  "Allowed formats: PDF, JPG, JPEG, PNG and WEBP.",
  "Maximum file size: 5 MB per file.",
  "Upload clear and readable documents.",
  "Upload the correct document against its respective category.",
  "Documents will be reviewed by the Legal team.",
  "Uploading does not mean automatic approval.",
];

export const DEFAULT_REQUEST_NOTE = `Dear Hospital Team,

Please upload the pending documents listed below so that our Legal team can proceed with the verification process.

Please ensure that all documents are clear, valid and readable.

Thank you.`;

const STATUS_LABELS = {
  not_sent: "Not Sent",
  sent: "Sent",
  active: "Sent",
  partially_received: "Partially Received",
  partial: "Partially Received",
  complete: "Complete",
  completed: "Complete",
  expired: "Expired",
  revoked: "Revoked",
};

const DISPLAY_STATUSES = ["Not Sent", "Sent", "Partially Received", "Complete", "Expired", "Revoked"];

/** Frontend-only hospital form. preview=1 never calls the upload API. */
export function referenceUploadPath(c) {
  const params = new URLSearchParams();
  params.set("preview", "1");
  const hospital = String(c?.crm?.hospitalName || c?.h || "").trim();
  const contact = String(c?.crm?.contactPerson || "").trim();
  const email = String(c?.documentRequest?.email || requestRecipientEmail(c) || "").trim();
  if (hospital) params.set("hospital", hospital);
  if (contact) params.set("contact", contact);
  if (email) params.set("email", email);
  return `/documents/upload?${params.toString()}`;
}

export function previewUploadView(params) {
  const read = (key) => String(params?.get?.(key) || "").trim();
  return {
    hospitalName: read("hospital") || "Sample Hospital",
    contactPerson: read("contact") || "Hospital contact",
    recipientEmail: read("email") || "hospital@example.com",
    reference: "",
    requestedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    status: "preview",
    categories: [
      "Hospital Registration",
      "Entity Registration",
      "Authorized Representative",
      "Tax / GST Details",
      "Hospital License",
      "Service Agreement",
    ].map((category, index) => ({
      itemId: index + 1,
      code: `preview_${index + 1}`,
      category,
      ...categoryExpectation(category),
      maxBytes: 5 * 1024 * 1024,
      allowedExtensions: [".pdf", ".jpg", ".jpeg", ".png", ".webp"],
      outstanding: true,
      existingFile: "",
    })),
  };
}

export function expectationFromDocumentType(type) {
  const name = String(type?.name || "").trim();
  const fallback = categoryExpectation(name);
  return {
    code: String(type?.code || "").trim().toUpperCase(),
    value: name,
    label: name,
    explanation: String(type?.description || fallback.explanation).trim(),
    requirement: type?.isRequired === false ? "Optional" : "Mandatory",
    formats: fallback.formats,
    maxSize: `${Number(type?.maxFileSizeMb) || 5} MB`,
  };
}

export function categoryExpectation(category) {
  const known = CATEGORY_EXPECTATIONS[category] || {
    requirement: "Optional",
    explanation: "Document requested by the Legal team for this category.",
  };
  return {
    requirement: known.requirement,
    explanation: known.explanation,
    formats: ACCEPTED_DOCUMENT_FORMATS,
    maxSize: "5 MB",
  };
}

/** Missing checklist categories, with the expectation copy for the request modal. */
export function requestableCategories(c) {
  return availableUploadOptions(c).map((option) => ({
    ...option,
    ...categoryExpectation(option.value),
  }));
}

export function requestRecipientEmail(c) {
  const contact = String(c?.crm?.contactEmail || "").trim();
  if (contact) return contact;
  return String(c?.crm?.hospitalEmail || "").trim();
}

export function emailError(value) {
  const email = String(value || "").trim();
  if (!email) return "Enter the recipient email.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
  return "";
}

export function requestStatusLabel(request) {
  if (!request) return "Not Sent";
  const raw = String(request.status || "").trim();
  if (!raw) return request.uploadUrl ? "Sent" : "Not Sent";
  if (DISPLAY_STATUSES.includes(raw)) return raw;
  const key = raw.toLowerCase().replace(/[\s-]+/g, "_");
  return STATUS_LABELS[key] || raw;
}

export function requestWasSent(request) {
  const label = requestStatusLabel(request);
  return label === "Sent" || label === "Partially Received" || label === "Complete" || label === "Expired" || label === "Revoked";
}

/** True after the hospital has already been through at least one document request. */
export function hasPriorDocumentRequest(c) {
  if (Array.isArray(c?.documentRequestHistory) && c.documentRequestHistory.length > 0) return true;
  if (requestWasSent(c?.documentRequest)) return true;
  return documentCounts(c).uploaded > 0;
}

export function issueDocuments(c) {
  return currentDocuments(c?.docs).filter((doc) => doc?.id != null && isIssueDocument(doc));
}

/** Codes for POST /additional-document-requests. Document ids are never included. */
export function selectedAdditionalCodes(codes) {
  const seen = new Set();
  const result = [];
  (Array.isArray(codes) ? codes : []).forEach((code) => {
    const normalized = String(code || "").trim().toUpperCase();
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    result.push(normalized);
  });
  return result;
}

function categoryCatalog(uploadTypes) {
  const rows = Array.isArray(uploadTypes) && uploadTypes.length ? uploadTypes : CLIENT_UPLOAD_DOCUMENT_TYPES;
  const nameByCode = new Map();
  const codeByName = new Map();
  rows.forEach((item) => {
    const code = String(item?.code || "").trim().toUpperCase();
    const name = String(item?.name || item?.value || item?.label || "").trim();
    if (!code || !name) return;
    nameByCode.set(code, name);
    codeByName.set(name.toLowerCase(), code);
  });
  return { nameByCode, codeByName };
}

export function canonicalCategory(label, uploadTypes) {
  const raw = String(label || "").trim();
  if (!raw) return "";
  const { nameByCode, codeByName } = categoryCatalog(uploadTypes);
  const asCode = raw.toUpperCase();
  if (nameByCode.has(asCode)) return nameByCode.get(asCode);
  const code = codeByName.get(raw.toLowerCase());
  if (code && nameByCode.has(code)) return nameByCode.get(code);
  return raw;
}

function uniqueCategories(values, uploadTypes) {
  const seen = new Set();
  const result = [];
  (Array.isArray(values) ? values : []).forEach((value) => {
    const label = canonicalCategory(value, uploadTypes);
    const key = label.toLowerCase();
    if (!label || seen.has(key)) return;
    seen.add(key);
    result.push(label);
  });
  return result;
}

function documentLabels(doc, uploadTypes) {
  return [doc?.t, doc?.category, doc?.name, doc?.code, doc?.documentCode, doc?.document_code]
    .map((value) => canonicalCategory(value, uploadTypes))
    .filter(Boolean);
}

export function matchingCurrentDocuments(c, category, uploadTypes) {
  const wanted = canonicalCategory(category, uploadTypes).toLowerCase();
  if (!wanted) return [];
  return currentDocuments(c?.docs).filter((doc) => (
    documentLabels(doc, uploadTypes).some((label) => label.toLowerCase() === wanted)
  ));
}

export function categoryHasAcceptedDocument(c, category, uploadTypes) {
  return matchingCurrentDocuments(c, category, uploadTypes).some((doc) => isAcceptedDocument(doc));
}

export function isOpenDocumentRequest(request) {
  const label = requestStatusLabel(request);
  return label === "Sent" || label === "Partially Received";
}

export function categoryIsWaiting(c, category, uploadTypes) {
  const name = canonicalCategory(category, uploadTypes);
  if (!name || !isOpenDocumentRequest(c?.documentRequest)) return false;
  const listed = uniqueCategories(c.documentRequest.openCategories || [], uploadTypes)
    .some((item) => item.toLowerCase() === name.toLowerCase());
  if (!listed) return false;
  return !categoryHasAcceptedDocument(c, name, uploadTypes);
}

/**
 * Client-upload progress against the backend document master (6 types by default).
 * Checklist-only items never inflate this counter.
 */
export function documentCounts(c, uploadCategories) {
  return clientUploadDocumentCounts(c, uploadCategories);
}

export function requestCounts(request, caseRow, uploadTypes) {
  const requested = uniqueCategories(
    request?.requestedCategories?.length ? request.requestedCategories : (request?.openCategories || []),
    uploadTypes,
  );
  if (!caseRow) {
    return {
      requested: requested.length,
      waiting: uniqueCategories(request?.openCategories || [], uploadTypes).length,
    };
  }
  return {
    requested: requested.length,
    waiting: waitingCategoryNames({ ...caseRow, documentRequest: request }, uploadTypes).length,
  };
}

/**
 * Open-request categories that still have no accepted current document.
 * Issue Found files stay outstanding. Duplicate categories and older requests do not add extra counts.
 */
export function waitingCategoryNames(c, uploadTypes) {
  if (!isOpenDocumentRequest(c?.documentRequest)) return [];
  return uniqueCategories(c.documentRequest.openCategories || [], uploadTypes)
    .filter((name) => !categoryHasAcceptedDocument(c, name, uploadTypes));
}

/** Short mark used next to received/expected counts. */
export function documentCountMark(c) {
  const label = requestStatusLabel(c?.documentRequest);
  if ((label === "Sent" || label === "Partially Received") && waitingCategoryNames(c).length > 0) return "Waiting";
  if (label === "Complete") return "Complete";
  if (label === "Expired") return "Expired";
  return "";
}

export function formatRequestDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export const UPLOAD_LINK_EMAILED_MESSAGE = "Upload link has been emailed to the hospital.";

/** Resolve a backend path against this site. Never appends a token. */
export function displayUploadUrl(uploadUrl) {
  const value = String(uploadUrl || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/") && typeof window !== "undefined") return `${window.location.origin}${value}`;
  return value;
}

/**
 * Copy/Open only when the server already supplied a real upload URL.
 * History does not include the token, and this function never builds one.
 */
export function usableUploadUrl(request) {
  const raw = String(request?.uploadUrl || "").trim();
  if (!raw || (!/^https?:\/\//i.test(raw) && !raw.startsWith("/"))) return "";
  const value = displayUploadUrl(raw);
  let url;
  try {
    url = new URL(value, "http://localhost");
  } catch {
    return "";
  }
  if (url.searchParams.get("preview") === "1") return "";
  if (/\/documents\/upload\/?$/i.test(url.pathname)) {
    const token = String(url.searchParams.get("token") || "").trim();
    if (!token || /^(undefined|null)$/i.test(token) || /^preview([_-]|$)/i.test(token)) return "";
  }
  return value;
}

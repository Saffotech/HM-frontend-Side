import { platformApi } from "./platformClient.js";

const casePath = (caseId) => `/platform/legal/cases/${encodeURIComponent(caseId)}`;

export function listLegalCases() {
  return platformApi("/platform/legal/cases");
}

export function getLegalCase(caseId) {
  return platformApi(casePath(caseId));
}

export function updateLegalChecklist(caseId, body) {
  return platformApi(`${casePath(caseId)}/checklist`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function updateLegalFinance(caseId, body) {
  return platformApi(`${casePath(caseId)}/finance`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function requestLegalEscalation(caseId) {
  return platformApi(`${casePath(caseId)}/escalation/request`, { method: "POST" });
}

export function decideLegalEscalation(caseId, status) {
  return platformApi(`${casePath(caseId)}/escalation`, {
    method: "POST",
    body: JSON.stringify({ status }),
  });
}

export function uploadLegalDocument(caseId, category, file) {
  const body = new FormData();
  body.append("category", category);
  body.append("file", file);
  return platformApi(`${casePath(caseId)}/documents`, { method: "POST", body });
}

export function downloadLegalDocument(caseId, documentId) {
  return platformApi(`${casePath(caseId)}/documents/${encodeURIComponent(documentId)}`, {
    responseType: "blob",
  });
}

export function verifyLegalDocument(caseId, documentId) {
  return platformApi(`${casePath(caseId)}/documents/${encodeURIComponent(documentId)}/verify`, {
    method: "POST",
  });
}

export function requestLegalDocumentChanges(caseId, documentId, remarks) {
  const params = new URLSearchParams();
  const text = String(remarks || "").trim();
  if (text) params.set("remarks", text);
  const query = params.toString();
  return platformApi(
    `${casePath(caseId)}/documents/${encodeURIComponent(documentId)}/request-changes${query ? `?${query}` : ""}`,
    { method: "POST" },
  );
}

/**
 * Queue an initial client document request email.
 * POST /platform/legal/cases/{id}/document-requests
 * Body: { confirm_live_recipient?, expected_recipient_email? }
 * Response: DocumentRequestQueued (202). Raw upload tokens are never returned by the API.
 */
export function createLegalDocumentRequest(caseId, {
  confirmLiveRecipient = false,
  expectedRecipientEmail,
  email,
} = {}) {
  const expected = String(expectedRecipientEmail || email || "").trim();
  const body = {
    confirm_live_recipient: Boolean(confirmLiveRecipient),
  };
  if (expected) body.expected_recipient_email = expected;
  return platformApi(`${casePath(caseId)}/document-requests`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/**
 * Queue a resubmission request for specific legal documents.
 * POST /platform/legal/cases/{id}/resubmission-requests
 * Body: { document_ids, confirm_live_recipient?, expected_recipient_email? }
 */
export function createLegalResubmissionRequest(caseId, {
  documentIds = [],
  confirmLiveRecipient = false,
  expectedRecipientEmail,
  email,
} = {}) {
  const expected = String(expectedRecipientEmail || email || "").trim();
  const body = {
    document_ids: Array.isArray(documentIds) ? documentIds : [],
    confirm_live_recipient: Boolean(confirmLiveRecipient),
  };
  if (expected) body.expected_recipient_email = expected;
  return platformApi(`${casePath(caseId)}/resubmission-requests`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/**
 * Compatibility wrapper used when Legal requests changes on a category.
 * Prefer createLegalResubmissionRequest with explicit document ids.
 */
export function resendLegalDocumentRequest(caseId, categoryOrOptions) {
  if (categoryOrOptions && typeof categoryOrOptions === "object" && !Array.isArray(categoryOrOptions)) {
    return createLegalResubmissionRequest(caseId, categoryOrOptions);
  }
  return createLegalResubmissionRequest(caseId, { documentIds: [] });
}

/** GET /platform/legal/cases/{id}/document-requests */
export function listLegalDocumentRequests(caseId) {
  return platformApi(`${casePath(caseId)}/document-requests`);
}

/**
 * Revoke an active document request.
 * POST /platform/legal/cases/{id}/document-requests/{request_id}/revoke
 */
export function revokeLegalDocumentRequest(caseId, requestId) {
  return platformApi(
    `${casePath(caseId)}/document-requests/${encodeURIComponent(requestId)}/revoke`,
    { method: "POST" },
  );
}

/**
 * Queue an additional document request for selected master codes.
 * POST /platform/legal/cases/{id}/additional-document-requests
 * Body: { codes, confirm_live_recipient?, expected_recipient_email? }
 */
export function createLegalAdditionalDocumentRequest(caseId, {
  codes = [],
  confirmLiveRecipient = false,
  expectedRecipientEmail,
  email,
} = {}) {
  const expected = String(expectedRecipientEmail || email || "").trim();
  const body = {
    codes: Array.isArray(codes) ? codes.map((code) => String(code || "").trim().toUpperCase()).filter(Boolean) : [],
    confirm_live_recipient: Boolean(confirmLiveRecipient),
  };
  if (expected) body.expected_recipient_email = expected;
  return platformApi(`${casePath(caseId)}/additional-document-requests`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/**
 * Document master used by client upload requests.
 * GET /platform/document-types?requirement_type=CLIENT_UPLOAD&active=true
 */
export function listClientUploadDocumentTypes() {
  const params = new URLSearchParams({
    requirement_type: "CLIENT_UPLOAD",
    active: "true",
    page: "1",
    page_size: "100",
  });
  return platformApi(`/platform/document-types?${params.toString()}`);
}

export function decideLegalCase(caseId, body) {
  return platformApi(`${casePath(caseId)}/decision`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function resubmitLegalCase(caseId) {
  return platformApi(`${casePath(caseId)}/resubmit`, { method: "POST" });
}

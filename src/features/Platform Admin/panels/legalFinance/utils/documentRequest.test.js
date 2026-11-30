import assert from "node:assert/strict";
import test from "node:test";
import { mapDocumentRequestFromHistory, mapLegalCase } from "../../../shared/api/legalCaseModel.js";
import {
  categoryExpectation,
  categoryIsWaiting,
  documentCountMark,
  documentCounts,
  emailError,
  hasPriorDocumentRequest,
  referenceUploadPath,
  requestCounts,
  requestRecipientEmail,
  requestStatusLabel,
  requestableCategories,
  selectedAdditionalCodes,
  UPLOAD_LINK_EMAILED_MESSAGE,
  usableUploadUrl,
  waitingCategoryNames,
} from "./documentRequest.js";

test("document request mapping keeps the server upload link", () => {
  const mapped = mapLegalCase({
    id: 12,
    lead_id: 1,
    hospital_name: "City Hospital",
    status: "In Review",
    document_request: {
      status: "partially_received",
      email: "hospital@example.com",
      sent_at: "2026-11-26T10:30:00Z",
      upload_url: "https://example.com/public/document-upload/secure-token",
      open_categories: ["Hospital License", "Tax / GST Details"],
      requested_categories: ["Hospital Registration", "Hospital License", "Tax / GST Details"],
      reference: "DR-12",
    },
    advance_received: false,
    ready_to_register: false,
  });
  assert.equal(mapped.documentRequest.email, "hospital@example.com");
  assert.equal(mapped.documentRequest.uploadUrl, "https://example.com/public/document-upload/secure-token");
  assert.deepEqual(mapped.documentRequest.openCategories, ["Hospital License", "Tax / GST Details"]);
  assert.equal(mapped.documentRequest.reference, "DR-12");
  assert.equal(requestStatusLabel(mapped.documentRequest), "Partially Received");
  assert.deepEqual(requestCounts(mapped.documentRequest), { requested: 3, waiting: 2 });

  const absent = mapLegalCase({
    id: 13,
    lead_id: 2,
    hospital_name: "City Hospital",
    status: "In Review",
    advance_received: false,
    ready_to_register: false,
  });
  assert.equal(absent.documentRequest, null);
  assert.equal(requestStatusLabel(absent.documentRequest), "Not Sent");
});

test("reference upload path stays on the frontend preview page", () => {
  const path = referenceUploadPath({
    id: 12,
    h: "City Hospital",
    crm: { hospitalName: "City Hospital", contactPerson: "Asha Rao", hospitalEmail: "desk@city.test" },
  });
  assert.match(path, /^\/documents\/upload\?/);
  const params = new URLSearchParams(path.split("?")[1]);
  assert.equal(params.get("preview"), "1");
  assert.equal(params.get("hospital"), "City Hospital");
  assert.equal(params.get("contact"), "Asha Rao");
  assert.equal(params.get("email"), "desk@city.test");
  assert.equal(params.get("ref"), null);
  assert.equal(params.get("token"), null);
});

test("recipient email prefers contact email then hospital email", () => {
  assert.equal(requestRecipientEmail({
    crm: { hospitalEmail: "desk@city.test", contactEmail: "asha@city.test" },
  }), "asha@city.test");
  assert.equal(requestRecipientEmail({
    crm: { hospitalEmail: "desk@city.test", contactEmail: "  " },
  }), "desk@city.test");
  assert.equal(emailError(""), "Enter the recipient email.");
  assert.equal(emailError("not-an-email"), "Enter a valid email address.");
  assert.equal(emailError("hospital@example.com"), "");
});

test("tax and licence follow the backend client-upload master as mandatory", () => {
  assert.equal(categoryExpectation("Tax / GST Details").requirement, "Mandatory");
  assert.equal(categoryExpectation("Hospital License").requirement, "Mandatory");
  assert.match(categoryExpectation("Tax / GST Details").explanation, /document master|tax or gst/i);
  const open = requestableCategories({ docs: [], cl: [] });
  assert.equal(open.some((item) => item.value === "Tax / GST Details"), true);
  assert.equal(open.some((item) => item.value === "Hospital address checked"), false);
  assert.equal(open.some((item) => item.value === "Contract signing requirements checked"), false);
  const afterUpload = requestableCategories({
    docs: [{ id: 1, t: "Hospital Registration", n: "reg.pdf", s: "Pending Review", isCurrent: true }],
    cl: [],
  });
  assert.equal(afterUpload.some((item) => item.value === "Hospital Registration"), false);
});

test("client upload counts use the six backend document types only", () => {
  const sixDocs = {
    docs: [
      { id: 1, t: "Hospital Registration", s: "Pending Review", isCurrent: true },
      { id: 2, t: "Entity Registration", s: "Pending Review", isCurrent: true },
      { id: 3, t: "Authorized Representative", s: "Pending Review", isCurrent: true },
      { id: 4, t: "Tax / GST Details", s: "Pending Review", isCurrent: true },
      { id: 5, t: "Hospital License", s: "Pending Review", isCurrent: true },
      { id: 6, t: "Service Agreement", s: "Changes Requested", isCurrent: true },
    ],
    cl: [
      { id: 10, t: "Hospital address checked", s: "Pending" },
      { id: 11, t: "Contract signing requirements checked", s: "Pending" },
      { id: 12, t: "Hospital registration documents reviewed", s: "Pending" },
    ],
  };
  assert.deepEqual(documentCounts(sixDocs), {
    received: 5,
    uploaded: 6,
    expected: 6,
    verified: 0,
    missing: [],
  });
});

test("document request history maps ACTIVE rows and keeps request ids for revoke", () => {
  const mapped = mapDocumentRequestFromHistory([
    {
      request_id: 44,
      request_type: "INITIAL",
      status: "COMPLETED",
      categories: ["Hospital Registration"],
      created_at: "2026-11-01T00:00:00Z",
      expires_at: "2026-11-02T00:00:00Z",
    },
    {
      request_id: 55,
      request_type: "RESUBMISSION",
      status: "ACTIVE",
      recipient_email: "desk@city.test",
      categories: ["Hospital License", "Tax / GST Details"],
      created_at: "2026-11-20T00:00:00Z",
      expires_at: "2026-11-27T00:00:00Z",
    },
  ]);
  assert.equal(mapped.status, "sent");
  assert.equal(mapped.requestId, 55);
  assert.equal(mapped.requestType, "RESUBMISSION");
  assert.equal(mapped.email, "desk@city.test");
  assert.equal(mapped.reference, "55");
  assert.equal(mapped.uploadUrl, "");
  assert.deepEqual(mapped.openCategories, ["Hospital License", "Tax / GST Details"]);
  assert.equal(mapDocumentRequestFromHistory([]), null);
});

test("waiting state follows an open request and does not verify a file", () => {
  const waiting = {
    docs: [],
    cl: [],
    documentRequest: { status: "sent", openCategories: ["Hospital License"], uploadUrl: "https://example.com/public/document-upload/tok" },
  };
  assert.equal(categoryIsWaiting(waiting, "Hospital License"), true);
  assert.equal(categoryIsWaiting(waiting, "Hospital Registration"), false);
  assert.equal(documentCountMark(waiting), "Waiting");
  assert.equal(documentCounts(waiting).received, 0);
  const expired = {
    ...waiting,
    documentRequest: { ...waiting.documentRequest, status: "expired" },
  };
  assert.equal(categoryIsWaiting(expired, "Hospital License"), false);
  assert.equal(documentCountMark(expired), "Expired");
});

test("prior document request switches the CTA after the first request", () => {
  assert.equal(hasPriorDocumentRequest({ documentRequest: null, documentRequestHistory: [], cl: [], docs: [] }), false);
  assert.equal(hasPriorDocumentRequest({
    documentRequest: null,
    documentRequestHistory: [],
    docs: [{ id: 1, t: "Hospital License", s: "Changes Requested", isCurrent: true }],
  }), true);
  assert.equal(hasPriorDocumentRequest({
    documentRequestHistory: [{ requestId: 2, status: "complete" }],
    documentRequest: null,
    cl: [],
    docs: [],
  }), true);
  assert.equal(hasPriorDocumentRequest({
    documentRequest: { status: "sent" },
    documentRequestHistory: [],
    cl: [],
    docs: [],
  }), true);
});

const CLIENT_CATEGORIES = [
  "Hospital Registration",
  "Entity Registration",
  "Authorized Representative",
  "Tax / GST Details",
  "Hospital License",
  "Service Agreement",
];

function uploadedCase(overrides = {}) {
  const docs = CLIENT_CATEGORIES.map((category, index) => ({
    id: index + 1,
    t: category,
    s: "Pending Review",
    isCurrent: true,
  }));
  return {
    docs,
    documentRequestHistory: [
      { requestId: 1, status: "complete", categories: CLIENT_CATEGORIES },
    ],
    documentRequest: {
      status: "sent",
      requestType: "ADDITIONAL_DOCUMENTS",
      openCategories: ["Hospital License"],
      requestedCategories: ["Hospital License"],
    },
    ...overrides,
  };
}

test("waiting ignores requested categories that already have an accepted upload", () => {
  const received = uploadedCase();
  assert.equal(documentCounts(received).received, 6);
  assert.equal(documentCounts(received).expected, 6);
  assert.deepEqual(waitingCategoryNames(received), []);
  assert.deepEqual(requestCounts(received.documentRequest, received), { requested: 1, waiting: 0 });
  assert.equal(categoryIsWaiting(received, "Hospital License"), false);
  assert.equal(documentCountMark(received), "");
});

test("waiting counts a requested category with no upload and keeps issue found outstanding", () => {
  const missing = uploadedCase();
  missing.docs = missing.docs.filter((doc) => doc.t !== "Hospital License");
  assert.deepEqual(waitingCategoryNames(missing), ["Hospital License"]);
  assert.equal(requestCounts(missing.documentRequest, missing).waiting, 1);
  assert.equal(documentCounts(missing).received, 5);
  assert.equal(documentCountMark(missing), "Waiting");

  const issue = uploadedCase();
  issue.docs = issue.docs.map((doc) => (
    doc.t === "Hospital License" ? { ...doc, s: "Changes Requested" } : doc
  ));
  assert.equal(documentCounts(issue).received, 5);
  assert.equal(documentCounts(issue).uploaded, 6);
  assert.deepEqual(waitingCategoryNames(issue), ["Hospital License"]);
  assert.equal(categoryIsWaiting(issue, "Hospital License"), true);
});

test("waiting counts each category once and ignores superseded files and closed requests", () => {
  const duplicated = {
    docs: [
      { id: 1, t: "Hospital License", s: "Pending Review", isCurrent: true },
      { id: 2, t: "Hospital License", s: "Verified", isCurrent: true },
      { id: 3, t: "Hospital License", s: "Verified", isCurrent: false },
    ],
    documentRequest: {
      status: "sent",
      openCategories: ["Hospital License", "HOSPITAL_LICENSE", "Hospital License"],
      requestedCategories: ["HOSPITAL_LICENSE", "Hospital License"],
    },
  };
  assert.deepEqual(requestCounts(duplicated.documentRequest, duplicated), { requested: 1, waiting: 0 });

  const superseded = {
    docs: [{ id: 4, t: "Hospital License", code: "HOSPITAL_LICENSE", s: "Verified", isCurrent: false }],
    documentRequest: {
      status: "sent",
      openCategories: ["HOSPITAL_LICENSE"],
      requestedCategories: ["HOSPITAL_LICENSE"],
    },
  };
  assert.deepEqual(waitingCategoryNames(superseded), ["Hospital License"]);

  const closed = {
    docs: [],
    documentRequestHistory: [
      { requestId: 8, status: "complete", categories: CLIENT_CATEGORIES },
    ],
    documentRequest: {
      status: "complete",
      openCategories: [],
      requestedCategories: CLIENT_CATEGORIES,
    },
  };
  assert.deepEqual(waitingCategoryNames(closed), []);
  assert.equal(requestCounts(closed.documentRequest, closed).waiting, 0);
});

test("additional document request payload is category codes only", () => {
  assert.deepEqual(
    selectedAdditionalCodes([" hospital_license ", "HOSPITAL_LICENSE", "", "tax_gst_details"]),
    ["HOSPITAL_LICENSE", "TAX_GST_DETAILS"],
  );
  const payload = { codes: selectedAdditionalCodes(["HOSPITAL_LICENSE", "ENTITY_REGISTRATION"]) };
  assert.deepEqual(payload, { codes: ["HOSPITAL_LICENSE", "ENTITY_REGISTRATION"] });
  assert.equal("documentIds" in payload, false);
  assert.equal("document_ids" in payload, false);
});

test("history upload links are used only when the server already returned one", () => {
  const hidden = mapDocumentRequestFromHistory([
    {
      request_id: 9,
      request_type: "ADDITIONAL_DOCUMENTS",
      status: "ACTIVE",
      categories: ["Hospital License"],
      token: "raw-upload-token",
      upload_token: "raw-upload-token",
    },
  ]);
  assert.equal(hidden.uploadUrl, "");
  assert.equal(usableUploadUrl(hidden), "");
  assert.equal(UPLOAD_LINK_EMAILED_MESSAGE, "Upload link has been emailed to the hospital.");

  const preview = usableUploadUrl({ uploadUrl: referenceUploadPath({ h: "City Hospital" }) });
  assert.equal(preview, "");
  assert.equal(usableUploadUrl({ uploadUrl: "raw-upload-token" }), "");
  assert.equal(usableUploadUrl({ uploadUrl: "/documents/upload" }), "");

  const provided = mapDocumentRequestFromHistory([
    {
      request_id: 10,
      status: "ACTIVE",
      categories: ["Hospital License"],
      upload_url: "https://example.com/documents/upload?token=server-token",
    },
  ]);
  assert.equal(provided.uploadUrl, "https://example.com/documents/upload?token=server-token");
  assert.equal(usableUploadUrl(provided), provided.uploadUrl);
});

/** Maps the Legal and Finance case contract. Amounts are whole rupees. */

/**
 * Backend-supported staff/client upload categories (legal_case_service.DOCUMENT_CATEGORIES
 * and document_type_service CLIENT_UPLOAD master). Checklist-only labels are not uploadable.
 */
export const DOCUMENT_CATEGORIES = [
  "Hospital Registration",
  "Entity Registration",
  "Authorized Representative",
  "Tax / GST Details",
  "Hospital License",
  "Service Agreement",
];

/**
 * Backend-seeded CLIENT_UPLOAD document types (document_type_service.UPLOADS).
 * Prefer listClientUploadDocumentTypes() at runtime; this is the contract-aligned fallback.
 */
export const CLIENT_UPLOAD_DOCUMENT_TYPES = [
  { code: "HOSPITAL_REGISTRATION", name: "Hospital Registration", description: "Upload the hospital registration certificate.", isRequired: true },
  { code: "ENTITY_REGISTRATION", name: "Entity Registration", description: "Upload entity registration.", isRequired: true },
  { code: "AUTHORIZED_REPRESENTATIVE", name: "Authorized Representative", description: "Upload authorized representative proof.", isRequired: true },
  { code: "TAX_GST_DETAILS", name: "Tax / GST Details", description: "Upload tax or GST details.", isRequired: true },
  { code: "HOSPITAL_LICENSE", name: "Hospital License", description: "Upload the hospital license.", isRequired: true },
  { code: "SERVICE_AGREEMENT", name: "Service Agreement", description: "Upload the service agreement.", isRequired: true },
];

export function mapDocumentType(row) {
  if (!row || typeof row !== "object") return null;
  const code = String(row.code || "").trim().toUpperCase();
  const name = String(row.name || "").trim();
  if (!code || !name) return null;
  return {
    id: row.id ?? null,
    code,
    name,
    description: String(row.description || "").trim(),
    isRequired: row.is_required !== false && row.isRequired !== false,
    isActive: row.is_active !== false && row.isActive !== false,
    requirementType: String(row.requirement_type || row.requirementType || "CLIENT_UPLOAD").trim(),
    allowedFileTypes: Array.isArray(row.allowed_file_types || row.allowedFileTypes)
      ? (row.allowed_file_types || row.allowedFileTypes)
      : [],
    maxFileSizeMb: Number(row.max_file_size_mb || row.maxFileSizeMb) || 5,
    displayOrder: Number(row.display_order ?? row.displayOrder ?? 0) || 0,
  };
}

export function mapClientUploadDocumentTypes(body) {
  const rows = Array.isArray(body) ? body : [];
  const mapped = rows.map(mapDocumentType).filter(Boolean)
    .filter((item) => item.requirementType === "CLIENT_UPLOAD" && item.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
  return mapped.length ? mapped : CLIENT_UPLOAD_DOCUMENT_TYPES.map((item) => ({
    ...item,
    id: null,
    isActive: true,
    requirementType: "CLIENT_UPLOAD",
    allowedFileTypes: [".pdf", ".jpg", ".jpeg", ".png", ".webp"],
    maxFileSizeMb: 5,
    displayOrder: 0,
  }));
}

/** Prefer current documents. Mapper defaults isCurrent=true when LegalCaseOut omits is_current. */
export function currentDocuments(docs) {
  const list = Array.isArray(docs) ? docs : [];
  return list.filter((doc) => doc?.isCurrent !== false);
}

export const DOCUMENT_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png", ".webp"];
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const DISCOUNT_ESCALATION_LIMIT = 10;
export const FREQUENCIES = ["Annual", "Half-yearly", "Quarterly", "Monthly"];
export const CONDITION_OWNERS = ["Accounts Team", "Sales Owner"];
export const DECIDED_STATUSES = ["Approved", "Rejected", "Conditionally Approved"];
export const NOT_SET = "Not Set";

export function manualTerm(caseRow, value) {
  if (caseRow?.empty) return "Not Provided";
  if (!caseRow?.fr && !caseRow?.commercialChange) return NOT_SET;
  return value;
}

export function catalogTerm(caseRow, value) {
  if (caseRow?.empty) return "Not Provided";
  if (!caseRow?.fr && !caseRow?.commercialChange && !(Number(caseRow?.fin?.std) > 0)) return NOT_SET;
  return value;
}

export function billingSource(caseRow) {
  if (caseRow?.empty) return "";
  if (caseRow?.commercialChange) return "CRM agreement changed · finance review required";
  if (caseRow?.fr) return "Reviewed by Legal & Finance";
  return "From CRM";
}

export const EMPTY_FINANCE = {
  mod: "",
  std: 0,
  yrs: 1,
  impl: 0,
  trn: 0,
  tax: 0,
  freq: "Annual",
  adv: 0,
  cr: 0,
  gst: "",
  po: "No",
  mail: "",
};

function textOrNull(value) {
  const text = String(value ?? "").trim();
  return text || null;
}

export function wholeRupees(value) {
  if (typeof value === "string" && value.trim() === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number) || !Number.isInteger(number)) return null;
  return number;
}

export function caseIsDecided(status) {
  return DECIDED_STATUSES.includes(status);
}

export function documentFileError(file) {
  if (!file) return "Choose a file.";
  const name = String(file.name || "").toLowerCase();
  if (!DOCUMENT_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return "Upload a PDF, JPG, PNG, or WEBP file.";
  }
  if (!file.size) return "The file is empty.";
  if (file.size > MAX_DOCUMENT_BYTES) return "The file must be 5 MB or smaller.";
  return "";
}

export function financeFormFromCase(caseRow) {
  const saved = caseRow?.fin;
  const form = {
    ...(saved || EMPTY_FINANCE),
    disc: Number(caseRow?.disc) || 0,
  };
  const crmCycle = caseRow?.crm?.billingCycle;
  if (FREQUENCIES.includes(crmCycle)) form.freq = crmCycle;
  return form;
}

export function financePayload(form) {
  const discount = wholeRupees(form?.disc);
  const standardPrice = wholeRupees(form?.std);
  const years = wholeRupees(form?.yrs);
  const implementationFee = wholeRupees(form?.impl);
  const trainingFee = wholeRupees(form?.trn);
  const taxPercent = wholeRupees(form?.tax);
  const advancePercent = wholeRupees(form?.adv);
  const creditDays = wholeRupees(form?.cr);
  if (
    discount == null
    || standardPrice == null
    || years == null
    || implementationFee == null
    || trainingFee == null
    || taxPercent == null
    || advancePercent == null
    || creditDays == null
  ) {
    return null;
  }
  if (discount < 0 || discount > 100 || advancePercent < 0 || advancePercent > 100 || taxPercent < 0 || taxPercent > 100) {
    return null;
  }
  if (years < 1 || years > 10 || creditDays < 0 || creditDays > 365) return null;
  if ([standardPrice, implementationFee, trainingFee].some((amount) => amount < 0 || amount > 10_000_000)) return null;
  if (!FREQUENCIES.includes(form?.freq)) return null;
  return {
    discount,
    standard_price: standardPrice,
    years,
    implementation_fee: implementationFee,
    training_fee: trainingFee,
    tax_percent: taxPercent,
    advance_percent: advancePercent,
    credit_days: creditDays,
    frequency: form.freq,
    modules: textOrNull(form.mod),
    gstin: textOrNull(form.gst),
    po_required: form.po === "Yes" ? "Yes" : "No",
    invoice_email: textOrNull(form.mail),
  };
}

export function decisionPayload(kind, reason, condition) {
  const text = String(reason ?? "").trim();
  if (!text) return null;
  const body = { status: kind, reason: text };
  if (kind !== "Conditionally Approved") return body;
  const conditionText = String(condition?.c ?? "").trim();
  const owner = condition?.o;
  if (!conditionText || !CONDITION_OWNERS.includes(owner)) return null;
  body.condition = conditionText;
  body.condition_owner = owner;
  return body;
}

export function checklistPayload(item) {
  const id = Number(item?.id);
  if (!Number.isInteger(id)) return null;
  return {
    items: [
      {
        id,
        status: item.s,
        note: textOrNull(item.n),
      },
    ],
  };
}

function fileLabel(value) {
  const text = String(value ?? "").replace(/\\/g, "/").split("/").filter(Boolean).pop()?.trim();
  return text || "Document";
}

function uploaderName(doc) {
  const name = String(doc?.uploaded_by_name ?? "").trim();
  if (name) return name;
  const source = String(doc?.upload_source || doc?.uploadSource || "").trim().toUpperCase();
  if (source === "CLIENT") return "Hospital";
  return "—";
}

function stringList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (typeof item === "string") return item.trim();
    if (item && typeof item === "object") return String(item.category || item.name || "").trim();
    return "";
  }).filter(Boolean);
}

/**
 * Document request returned with a legal case.
 * The upload URL must be the backend token URL. This mapper never builds one.
 * @typedef {object} DocumentRequest
 * @property {string} status
 * @property {string} email
 * @property {string} sentAt
 * @property {string} uploadUrl
 * @property {string[]} openCategories
 * @property {string[]} requestedCategories
 * @property {string} reference
 * @property {string} expiresAt
 */
export function mapDocumentRequest(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const requestIdRaw = raw.request_id ?? raw.requestId ?? raw.id;
  const requestId = requestIdRaw != null && requestIdRaw !== "" && Number.isFinite(Number(requestIdRaw))
    ? Number(requestIdRaw)
    : null;
  return {
    status: String(raw.status || "").trim(),
    email: String(raw.email || raw.recipient_email || "").trim(),
    sentAt: raw.sent_at || raw.sentAt || raw.created_at || "",
    uploadUrl: String(raw.upload_url || raw.uploadUrl || "").trim(),
    openCategories: stringList(raw.open_categories || raw.openCategories),
    requestedCategories: stringList(raw.requested_categories || raw.requestedCategories || raw.categories),
    reference: String(raw.reference || raw.request_reference || requestId || "").trim(),
    expiresAt: raw.expires_at || raw.expiresAt || "",
    requestId,
    requestType: String(raw.request_type || raw.requestType || "").trim(),
  };
}

const HISTORY_STATUS = {
  ACTIVE: "sent",
  COMPLETED: "complete",
  EXPIRED: "expired",
  REVOKED: "revoked",
};

/**
 * Map GET /platform/legal/cases/{id}/document-requests history into the UI documentRequest shape.
 * The history payload does not include the upload token. Keep upload_url only when the row
 * already has one. Never build a hospital link from a token field.
 */
export function mapDocumentRequestFromHistory(rows) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const active = rows.find((row) => String(row?.status || "").toUpperCase() === "ACTIVE");
  const row = active || rows[0];
  if (!row || typeof row !== "object") return null;
  const statusRaw = String(row.status || "").trim().toUpperCase();
  const categories = stringList(row.categories);
  return mapDocumentRequest({
    status: HISTORY_STATUS[statusRaw] || String(row.status || "").trim().toLowerCase(),
    email: row.recipient_email || row.email || "",
    sent_at: row.created_at || row.sent_at || "",
    upload_url: String(row.upload_url || row.uploadUrl || "").trim(),
    open_categories: statusRaw === "ACTIVE" ? categories : [],
    requested_categories: categories,
    reference: row.request_id != null ? String(row.request_id) : "",
    expires_at: row.expires_at || "",
    request_id: row.request_id,
    request_type: row.request_type || "",
  });
}

export function mapDocumentRequestHistory(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => {
    if (!row || typeof row !== "object") return null;
    const statusRaw = String(row.status || "").trim().toUpperCase();
    return {
      requestId: row.request_id != null ? Number(row.request_id) : null,
      requestType: String(row.request_type || "").trim(),
      status: HISTORY_STATUS[statusRaw] || String(row.status || "").trim().toLowerCase(),
      statusRaw,
      categories: stringList(row.categories),
      email: String(row.recipient_email || row.email || "").trim(),
      createdAt: row.created_at || "",
      expiresAt: row.expires_at || "",
      completedAt: row.completed_at || "",
      emailStatus: row.email_status || "",
    };
  }).filter(Boolean);
}

export function mapLegalCase(row) {
  if (!row || row.id == null) return null;
  const finance = row.finance || null;
  const decision = row.decision || null;
  return {
    id: row.id,
    lead: row.lead_id,
    h: row.hospital_name || "",
    city: row.city || "",
    plan: row.plan || "",
    crm: {
      hospitalName: row.hospital_name || "",
      hospitalType: row.hospital_type || "",
      city: row.city || "",
      state: row.state || "",
      hospitalEmail: row.hospital_email || "",
      contactPerson: row.contact_person || "",
      designation: row.designation || "",
      contactPhone: row.contact_phone || "",
      contactEmail: row.contact_email || "",
      leadId: row.lead_id ?? "",
      source: row.lead_source || "",
      priority: row.priority || "",
      assignedEmployee: row.assigned_employee_name || "",
      agreedAt: row.agreed_at || "",
      agreedBy: row.agreed_by_name || "",
      message: row.requirement || "",
      handoverNote: row.handover_note || "",
      plan: row.plan || "",
      billingCycle: row.billing_cycle || "",
    },
    commercialChange: row.commercial_change_note || "",
    disc: Number(row.discount) || 0,
    st: row.status || "",
    esc: row.escalation || "Not needed",
    pay: Boolean(row.advance_received),
    readyToRegister: Boolean(row.ready_to_register),
    fr: Boolean(finance?.reviewed),
    fin: finance
      ? {
        mod: finance.modules || "",
        std: finance.standard_price ?? 0,
        yrs: finance.years ?? 1,
        impl: finance.implementation_fee ?? 0,
        trn: finance.training_fee ?? 0,
        tax: finance.tax_percent ?? 0,
        freq: finance.frequency || "",
        adv: finance.advance_percent ?? 0,
        cr: finance.credit_days ?? 0,
        gst: finance.gstin || "",
        po: finance.po_required === "Yes" ? "Yes" : "No",
        mail: finance.invoice_email || "",
      }
      : null,
    docs: Array.isArray(row.documents)
      ? row.documents.map((doc) => {
        const hasCurrentFlag = typeof doc.is_current === "boolean" || typeof doc.isCurrent === "boolean";
        return {
          id: doc.id,
          n: fileLabel(doc.file_name),
          t: doc.category || "",
          by: uploaderName(doc),
          d: doc.uploaded_at || "",
          s: doc.status || "Pending Review",
          // LegalCaseOut currently omits is_current; default true to match backend getattr(..., True).
          isCurrent: hasCurrentFlag
            ? (doc.is_current !== false && doc.isCurrent !== false)
            : true,
          remarks: String(doc.review_remarks || doc.remarks || "").trim(),
        };
      })
      : [],
    cl: Array.isArray(row.checklist)
      ? row.checklist.map((item) => ({
        id: item.id,
        t: item.label || "",
        s: item.status || "Pending",
        n: item.note || "",
      }))
      : [],
    dec: decision ? { k: decision.status, r: decision.reason || "" } : (row.decision_reason ? { k: row.status, r: row.decision_reason } : null),
    cond: decision?.condition
      ? { c: decision.condition, o: decision.condition_owner || "" }
      : null,
    documentRequest: mapDocumentRequest(row.document_request || row.documentRequest),
  };
}

export function mapLegalCases(body) {
  if (!Array.isArray(body)) return { ok: false, cases: [] };
  return {
    ok: true,
    cases: body.map(mapLegalCase).filter(Boolean),
  };
}

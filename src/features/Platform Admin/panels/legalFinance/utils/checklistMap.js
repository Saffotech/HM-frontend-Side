import { CLIENT_UPLOAD_DOCUMENT_TYPES, currentDocuments } from "../../../shared/api/legalCaseModel.js";

/**
 * Backend document→checklist sync map (legal_case_service.CATEGORY_CHECKLIST).
 * Tax/GST is a CLIENT_UPLOAD type but is NOT in the backend sync map.
 * Checklist-only labels (address, contract signing) are not upload categories.
 */
export const CATEGORY_CHECKLIST = {
  "Hospital Registration": "Hospital registration documents reviewed",
  "Entity Registration": "Legal entity identity verified",
  "Authorized Representative": "Authorized signatory verified",
  "Hospital License": "Relevant licenses checked (where applicable)",
  "Service Agreement": "Agreement and data protection terms reviewed",
};

/** Backend document master CLIENT_UPLOAD names (document_type_service.UPLOADS). */
export const CLIENT_UPLOAD_CATEGORIES = [
  "Hospital Registration",
  "Entity Registration",
  "Authorized Representative",
  "Tax / GST Details",
  "Hospital License",
  "Service Agreement",
];

export const CHECKLIST_CATEGORY = Object.fromEntries(
  Object.entries(CATEGORY_CHECKLIST).map(([category, label]) => [label, category]),
);

export const TAX_GST_CATEGORY = "Tax / GST Details";

export function uploadCategoryLabel(category) {
  return category;
}

export function checklistStatusFromDocuments(docs) {
  if (!docs?.length) return null;
  if (docs.some((doc) => doc.s === "Changes Requested")) return "Issue Found";
  if (docs.some((doc) => doc.s !== "Verified")) return "Pending";
  return "Verified";
}

const NAME_BY_CODE = new Map(
  CLIENT_UPLOAD_DOCUMENT_TYPES.map((item) => [item.code, item.name]),
);

export function isIssueDocument(doc) {
  const status = String(doc?.s || doc?.status || "").trim().toLowerCase();
  return status === "changes requested" || status === "issue found";
}

/** A current upload counts as received only when Legal has not marked it Issue Found. */
export function isAcceptedDocument(doc) {
  return !isIssueDocument(doc);
}

/** Category name for a document, using its category text or master code when that is all the record has. */
export function documentCategoryName(doc) {
  const raw = String(doc?.t || doc?.category || doc?.name || "").trim();
  if (CLIENT_UPLOAD_CATEGORIES.includes(raw)) return raw;
  const code = String(doc?.code || doc?.documentCode || doc?.document_code || "").trim().toUpperCase();
  if (NAME_BY_CODE.has(code)) return NAME_BY_CODE.get(code);
  if (NAME_BY_CODE.has(raw.toUpperCase())) return NAME_BY_CODE.get(raw.toUpperCase());
  return raw;
}

function docsForCategory(c, category) {
  if (!category) return [];
  return currentDocuments(c?.docs).filter((doc) => documentCategoryName(doc) === category);
}

function rowFromChecklistItem(item, index, c) {
  const category = CHECKLIST_CATEGORY[item.t] || "";
  const docs = category ? docsForCategory(c, category) : [];
  return {
    key: item.id != null ? `cl-${item.id}` : `cl-${item.t}`,
    t: category || item.t,
    apiLabel: item.t,
    s: item.s,
    n: item.n || "",
    id: item.id,
    category,
    docs,
    clIndex: index,
    source: "checklist",
  };
}

/**
 * Render only checklist rows returned by the backend.
 * Never invent Tax/GST or other checklist items the API did not send.
 */
export function buildLegalChecklistRows(c) {
  const items = Array.isArray(c?.cl) ? c.cl : [];
  return items.map((item, index) => rowFromChecklistItem(item, index, c));
}

export const reviewComplete = (status) => status === "Verified" || status === "Not applicable";

/**
 * Staff upload categories accepted by the backend.
 * Only CLIENT_UPLOAD master names; omit categories that already have a current file.
 */
export function availableUploadOptions(c) {
  return CLIENT_UPLOAD_CATEGORIES
    .filter((category) => !docsForCategory(c, category).length)
    .map((category) => ({
      value: category,
      label: uploadCategoryLabel(category),
    }));
}

/**
 * Count distinct current client-upload document types.
 * `uploaded` is any current file. `received` excludes Issue Found / Changes Requested.
 * Duplicate files for one category count once. Superseded files are ignored.
 */
export function clientUploadDocumentCounts(c, uploadCategories = CLIENT_UPLOAD_CATEGORIES) {
  const expectedList = Array.isArray(uploadCategories) && uploadCategories.length
    ? uploadCategories.map((item) => (typeof item === "string" ? item : item?.name || item?.value || item?.label || "")).filter(Boolean)
    : CLIENT_UPLOAD_CATEGORIES;
  const uniqueExpected = [...new Set(expectedList)];
  const uploaded = new Set();
  const accepted = new Set();
  const verifiedTypes = new Set();
  currentDocuments(c?.docs).forEach((doc) => {
    const name = documentCategoryName(doc);
    if (!uniqueExpected.includes(name)) return;
    uploaded.add(name);
    if (isAcceptedDocument(doc)) accepted.add(name);
    if (doc.s === "Verified") verifiedTypes.add(name);
  });
  return {
    received: uniqueExpected.filter((name) => accepted.has(name)).length,
    uploaded: uniqueExpected.filter((name) => uploaded.has(name)).length,
    expected: uniqueExpected.length,
    verified: uniqueExpected.filter((name) => verifiedTypes.has(name)).length,
    missing: uniqueExpected.filter((name) => !uploaded.has(name)),
  };
}

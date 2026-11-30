import { currentDocuments } from "../../../shared/api/legalCaseModel.js";
import { DISCOUNT_LIMIT } from "../constants.js";
import { buildLegalChecklistRows, reviewComplete } from "./checklistMap.js";

export const checklistRows = (c) => buildLegalChecklistRows(c);

export const checklistTotal = (c) => checklistRows(c).length;

export const itemHasVerifiedFile = (row) =>
  Boolean(row?.docs?.length) && row.s === "Verified";

export const checklistDone = (c) =>
  checklistRows(c).filter((row) => reviewComplete(row.s)).length;

/** Current documents only when is_current is available; otherwise all mapped docs. */
export const currentCaseDocuments = (c) => currentDocuments(c?.docs);

export const docsVerified = (c) => currentCaseDocuments(c).filter((d) => d.s === "Verified").length;

/**
 * Mirrors backend legal_case_service._approval_blockers document rule:
 * at least 4 current uploads and every current document verified.
 */
export const docsReady = (c) => {
  const docs = currentCaseDocuments(c);
  return docs.length >= 4 && docs.every((d) => d.s === "Verified");
};

/**
 * Mirrors backend checklist rule: every returned checklist item must be
 * Verified or Not applicable. Empty checklist passes (same as backend any()).
 */
export const checklistComplete = (c) => {
  const items = Array.isArray(c?.cl) ? c.cl : [];
  return items.every((item) => reviewComplete(item.s));
};

export const checklistBlockingIncomplete = (c) => !checklistComplete(c);

export const isLegalDone = (c) => docsReady(c) && checklistComplete(c);

export const discountCleared = (c) => c.disc <= DISCOUNT_LIMIT || c.esc === "Approved";

export const isFinanceDone = (c) => c.fr && discountCleared(c);

/** What stops Approve / Conditionally Approve — aligned with backend _approval_blockers. */
export const decisionBlockers = (c) => {
  const b = [];
  if (!docsReady(c)) {
    b.push("At least 4 documents must be uploaded and all documents verified.");
  }
  if (!checklistComplete(c)) {
    const open = (Array.isArray(c?.cl) ? c.cl : [])
      .filter((item) => !reviewComplete(item.s))
      .map((item) => item.t);
    b.push(open.length
      ? `Complete every legal checklist item: ${open.join(", ")}`
      : "Complete every legal checklist item.");
  }
  if (!discountCleared(c)) {
    b.push(`Discount above ${DISCOUNT_LIMIT}% requires Finance Head escalation approval.`);
  }
  return b;
};

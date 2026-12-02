import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { formatPersonName } from "@/shared/utils/formatPersonName";
import { interpretPlatformError, platformCallMessage, shouldEndPlatformSession } from "../../../shared/api/platformErrors";
import {
  checklistPayload,
  decisionPayload,
  financePayload,
  mapClientUploadDocumentTypes,
  mapDocumentRequestFromHistory,
  mapDocumentRequestHistory,
  mapLegalCase,
  mapLegalCases,
} from "../../../shared/api/legalCaseModel";
import {
  decideLegalCase,
  decideLegalEscalation,
  downloadLegalDocument,
  createLegalAdditionalDocumentRequest,
  createLegalDocumentRequest,
  createLegalResubmissionRequest,
  listClientUploadDocumentTypes,
  listLegalDocumentRequests,
  requestLegalDocumentChanges,
  requestLegalEscalation,
  revokeLegalDocumentRequest,
  resubmitLegalCase,
  updateLegalChecklist,
  updateLegalFinance,
  uploadLegalDocument,
  verifyLegalDocument,
  listLegalCases,
} from "../../../shared/api/legalCasesApi";
import { usePlatform } from "../../../shared/context/PlatformContext";
import { WORKSPACES } from "../data/workspaces";
import { isOpenDocumentRequest, requestRecipientEmail } from "../utils/documentRequest";

async function withDocumentRequests(cases) {
  return Promise.all(cases.map(async (row) => {
    try {
      const history = await listLegalDocumentRequests(row.id);
      return {
        ...row,
        documentRequest: mapDocumentRequestFromHistory(history),
        documentRequestHistory: mapDocumentRequestHistory(history),
      };
    } catch {
      return {
        ...row,
        documentRequest: row.documentRequest || null,
        documentRequestHistory: row.documentRequestHistory || [],
      };
    }
  }));
}

const Ctx = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useLegalFinance = () => {
  const value = useContext(Ctx);
  if (!value) throw new Error("useLegalFinance must be used inside <LegalFinanceProvider>");
  return value;
};

const initialsOf = (name = "") =>
  name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");

function displayUser(user) {
  const name = formatPersonName(user?.name) || user?.email || "Legal & Finance";
  const role = user?.role === "legal_finance" ? "Legal & Finance" : (user?.role || "Legal & Finance");
  return {
    name,
    role,
    employeeId: user?.userId != null ? String(user.userId) : "—",
    department: "Legal & Finance",
    email: user?.email || "—",
    initials: initialsOf(name) || "LF",
  };
}

export function LegalFinanceProvider({ user, children }) {
  const { signOutPortal } = usePlatform();
  const me = useMemo(() => displayUser(user), [user]);

  const [wsType] = useState("Hospital");
  const [cases, setCases] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modal, setModal] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [clientUploadTypes, setClientUploadTypes] = useState(() => mapClientUploadDocumentTypes([]));

  const toast = useCallback((msg, err = false) => {
    const id = Date.now() + Math.random();
    setToastMsg({ id, msg, err });
    window.setTimeout(() => setToastMsg((current) => (current && current.id === id ? null : current)), 3200);
  }, []);

  const fail = useCallback((error) => {
    toast(platformCallMessage(error), true);
    if (shouldEndPlatformSession(error)) signOutPortal("legalFinance");
    return false;
  }, [signOutPortal, toast]);

  const replaceCase = useCallback((next) => {
    if (!next) return;
    setCases((current) => current.map((item) => {
      if (item.id !== next.id) return item;
      return {
        ...next,
        // LegalCaseOut does not include document_request; keep enriched request state.
        documentRequest: next.documentRequest !== undefined ? next.documentRequest : item.documentRequest,
        documentRequestHistory: next.documentRequestHistory !== undefined
          ? next.documentRequestHistory
          : item.documentRequestHistory,
      };
    }));
    setSelectedId(next.id);
  }, []);

  const casesRef = useRef(cases);
  casesRef.current = cases;

  const reportFailure = useCallback((error, fallback) => {
    const unavailable = error?.status === 404 || error?.status === 405 || error?.status === 501;
    const message = unavailable
      ? fallback
      : platformCallMessage(error);
    toast(message, true);
    if (shouldEndPlatformSession(error)) signOutPortal("legalFinance");
    return message;
  }, [signOutPortal, toast]);

  const loadClientUploadTypes = useCallback(async () => {
    try {
      const rows = await listClientUploadDocumentTypes();
      setClientUploadTypes(mapClientUploadDocumentTypes(rows));
    } catch {
      setClientUploadTypes(mapClientUploadDocumentTypes([]));
    }
  }, []);

  const reloadCases = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const mapped = mapLegalCases(await listLegalCases());
      if (!mapped.ok) {
        setLoadError("The case list was not in the expected format.");
        return;
      }
      const casesWithRequests = await withDocumentRequests(mapped.cases);
      setCases(casesWithRequests);
      setSelectedId((current) => (
        current != null && casesWithRequests.some((item) => item.id === current)
          ? current
          : (casesWithRequests[0]?.id ?? null)
      ));
    } catch (error) {
      setLoadError(platformCallMessage(error));
      if (shouldEndPlatformSession(error)) signOutPortal("legalFinance");
    } finally {
      setLoading(false);
    }
  }, [signOutPortal]);

  const syncCases = useCallback(async () => {
    try {
      const mapped = mapLegalCases(await listLegalCases());
      if (!mapped.ok) return;
      const casesWithRequests = await withDocumentRequests(mapped.cases);
      setCases(casesWithRequests);
      setSelectedId((current) => (
        current != null && casesWithRequests.some((item) => item.id === current)
          ? current
          : (casesWithRequests[0]?.id ?? null)
      ));
    } catch (error) {
      if (shouldEndPlatformSession(error)) signOutPortal("legalFinance");
    }
  }, [signOutPortal]);

  const refreshCaseDocumentRequest = useCallback(async (caseId) => {
    try {
      const history = await listLegalDocumentRequests(caseId);
      const documentRequest = mapDocumentRequestFromHistory(history);
      const documentRequestHistory = mapDocumentRequestHistory(history);
      setCases((current) => current.map((item) => (
        item.id === caseId ? { ...item, documentRequest, documentRequestHistory } : item
      )));
      return documentRequest;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    reloadCases();
    loadClientUploadTypes();
  }, [reloadCases, loadClientUploadTypes]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (!casesRef.current.some((item) => isOpenDocumentRequest(item.documentRequest))) return;
      syncCases();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [syncCases]);

  const openModal = useCallback((node, opts = {}) => setModal({ node, wide: !!opts.wide }), []);
  const closeModal = useCallback(() => setModal(null), []);
  const selectCase = useCallback((id) => setSelectedId(id), []);

  const applyResponse = useCallback((body, success) => {
    const next = mapLegalCase(body);
    if (!next) {
      toast("The server response did not include the case.", true);
      return false;
    }
    replaceCase(next);
    if (success) toast(success);
    return true;
  }, [replaceCase, toast]);

  const resendCategoryLink = useCallback(async (id, category) => {
    if (!category) {
      toast("Changes were saved. This document has no category to resend.", true);
      return true;
    }
    const current = casesRef.current.find((item) => item.id === id);
    const documentIds = (current?.docs || [])
      .filter((doc) => doc.t === category && doc.isCurrent !== false && (doc.s === "Changes Requested" || doc.s === "Pending Review"))
      .map((doc) => doc.id)
      .filter((docId) => docId != null);
    try {
      const queued = await createLegalResubmissionRequest(id, {
        documentIds,
        confirmLiveRecipient: true,
        expectedRecipientEmail: requestRecipientEmail(current),
      });
      if (queued?.request_id != null) {
        await refreshCaseDocumentRequest(id);
        toast(queued.duplicate
          ? "An active document request already exists."
          : "The hospital can replace this document from the emailed upload link.");
        return true;
      }
      toast("Changes were saved, but the resubmission request was not queued.", true);
      return true;
    } catch (error) {
      reportFailure(error, "Changes were saved. The hospital upload link could not be resent because that service is not available yet.");
      return true;
    }
  }, [refreshCaseDocumentRequest, reportFailure, toast]);

  const setDocStatus = useCallback(async (id, index, status, remarks = "") => {
    const current = cases.find((item) => item.id === id);
    const document = current?.docs?.[index];
    if (!document?.id) {
      toast("This document has no id from the server.", true);
      return false;
    }
    try {
      const body = status === "Verified"
        ? await verifyLegalDocument(id, document.id)
        : await requestLegalDocumentChanges(id, document.id, remarks);
      const saved = applyResponse(body, status === "Verified" ? "Document verified" : "Changes requested");
      if (!saved || status !== "Changes Requested") return saved;
      return resendCategoryLink(id, document.t);
    } catch (error) {
      return fail(error);
    }
  }, [applyResponse, cases, fail, resendCategoryLink, toast]);

  const addDocument = useCallback(async (id, { category, file }) => {
    try {
      return applyResponse(await uploadLegalDocument(id, category, file), "Document uploaded");
    } catch (error) {
      return fail(error);
    }
  }, [applyResponse, fail]);

  const loadDocumentFile = useCallback(async (caseId, documentId) => {
    try {
      return await downloadLegalDocument(caseId, documentId);
    } catch (error) {
      fail(error);
      return null;
    }
  }, [fail]);

  const setChecklistItem = useCallback(async (id, index, patch) => {
    const current = cases.find((item) => item.id === id);
    const item = current?.cl?.[index];
    if (!item) return false;
    const nextItem = { ...item, ...patch };
    const body = checklistPayload(nextItem);
    if (!body) {
      toast("This checklist item has no id from the server.", true);
      return false;
    }
    try {
      return applyResponse(await updateLegalChecklist(id, body), "Checklist saved");
    } catch (error) {
      return fail(error);
    }
  }, [applyResponse, cases, fail, toast]);

  const recordDecision = useCallback(async (id, kind, reason, cond) => {
    const body = decisionPayload(kind, reason, cond);
    if (!body) {
      toast(kind === "Conditionally Approved"
        ? "Enter the reason, condition, and condition owner."
        : "A reason is required.", true);
      return false;
    }
    try {
      const saved = applyResponse(await decideLegalCase(id, body), "Decision recorded");
      if (saved) await refreshCaseDocumentRequest(id);
      return saved;
    } catch (error) {
      return fail(error);
    }
  }, [applyResponse, fail, refreshCaseDocumentRequest, toast]);

  const resubmit = useCallback(async (id) => {
    const current = cases.find((item) => item.id === id);
    if (current?.st !== "Changes Requested") {
      toast("Resubmit is available only when the case status is Changes Requested.", true);
      return false;
    }
    try {
      const saved = applyResponse(await resubmitLegalCase(id), "Case returned to review");
      if (saved) await refreshCaseDocumentRequest(id);
      return saved;
    } catch (error) {
      return fail(error);
    }
  }, [applyResponse, cases, fail, refreshCaseDocumentRequest, toast]);

  const saveFinance = useCallback(async (id, values) => {
    const body = financePayload(values);
    if (!body) {
      toast("Enter whole rupees. Discount is required.", true);
      return { ok: false };
    }
    try {
      const saved = applyResponse(await updateLegalFinance(id, body), "Finance terms saved");
      return { ok: Boolean(saved) };
    } catch (error) {
      fail(error);
      return {
        ok: false,
        fieldErrors: interpretPlatformError(error, {
          discount: "disc",
          standard_price: "std",
          years: "yrs",
          implementation_fee: "impl",
          training_fee: "trn",
          tax_percent: "tax",
          advance_percent: "adv",
          credit_days: "cr",
          frequency: "freq",
          modules: "mod",
          gstin: "gst",
          po_required: "po",
          invoice_email: "mail",
        }).fieldErrors,
      };
    }
  }, [applyResponse, fail, toast]);

  const requestEscalation = useCallback(async (id) => {
    try {
      return applyResponse(await requestLegalEscalation(id), "Finance Head approval requested");
    } catch (error) {
      return fail(error);
    }
  }, [applyResponse, fail]);

  const sendDocumentRequest = useCallback(async (id, payload) => {
    try {
      const queued = await createLegalDocumentRequest(id, {
        confirmLiveRecipient: Boolean(payload?.confirmLiveRecipient),
        expectedRecipientEmail: payload?.email,
      });
      if (queued?.request_id == null) {
        const message = "The server did not confirm the document request.";
        toast(message, true);
        return { ok: false, message };
      }
      await refreshCaseDocumentRequest(id);
      setSelectedId(id);
      toast(queued.duplicate
        ? "An identical document request is already active."
        : "Document request sent. The hospital will receive the upload link by email.");
      return { ok: true, message: "", needsRecipientConfirm: false };
    } catch (error) {
      const detail = String(
        (typeof error?.detail === "string" && error.detail) || error?.message || "",
      );
      if (error?.status === 409 && /differs from the legal case snapshot/i.test(detail)) {
        return {
          ok: false,
          needsRecipientConfirm: true,
          message: detail,
        };
      }
      const message = reportFailure(
        error,
        "The document request was not sent. That service is not available yet.",
      );
      return { ok: false, message };
    }
  }, [refreshCaseDocumentRequest, reportFailure, toast]);

  const sendAdditionalDocumentRequest = useCallback(async (id, payload) => {
    try {
      const queued = await createLegalAdditionalDocumentRequest(id, {
        codes: payload?.codes || [],
        confirmLiveRecipient: Boolean(payload?.confirmLiveRecipient),
        expectedRecipientEmail: payload?.email,
      });
      if (queued?.request_id == null) {
        const message = "The server did not confirm the additional document request.";
        toast(message, true);
        return { ok: false, message };
      }
      await refreshCaseDocumentRequest(id);
      setSelectedId(id);
      toast(queued.duplicate
        ? "An identical document request is already active."
        : "Additional document request sent. The hospital will receive the upload link by email.");
      return { ok: true, message: "", needsRecipientConfirm: false };
    } catch (error) {
      const detail = String(
        (typeof error?.detail === "string" && error.detail) || error?.message || "",
      );
      if (error?.status === 409 && /differs from the legal case snapshot/i.test(detail)) {
        return {
          ok: false,
          needsRecipientConfirm: true,
          message: detail,
        };
      }
      const message = reportFailure(
        error,
        "The additional document request was not sent. That service is not available yet.",
      );
      return { ok: false, message };
    }
  }, [refreshCaseDocumentRequest, reportFailure, toast]);

  const sendResubmissionDocumentRequest = useCallback(async (id, payload) => {
    try {
      const queued = await createLegalResubmissionRequest(id, {
        documentIds: payload?.documentIds || [],
        confirmLiveRecipient: Boolean(payload?.confirmLiveRecipient),
        expectedRecipientEmail: payload?.email,
      });
      if (queued?.request_id == null) {
        const message = "The server did not confirm the resubmission request.";
        toast(message, true);
        return { ok: false, message };
      }
      await refreshCaseDocumentRequest(id);
      setSelectedId(id);
      toast(queued.duplicate
        ? "An identical document request is already active."
        : "Resubmission request sent. The hospital will receive the upload link by email.");
      return { ok: true, message: "", needsRecipientConfirm: false };
    } catch (error) {
      const detail = String(
        (typeof error?.detail === "string" && error.detail) || error?.message || "",
      );
      if (error?.status === 409 && /differs from the legal case snapshot/i.test(detail)) {
        return {
          ok: false,
          needsRecipientConfirm: true,
          message: detail,
        };
      }
      const message = reportFailure(
        error,
        "The resubmission request was not sent. That service is not available yet.",
      );
      return { ok: false, message };
    }
  }, [refreshCaseDocumentRequest, reportFailure, toast]);

  const revokeDocumentRequest = useCallback(async (id, requestId) => {
    if (requestId == null) {
      toast("This document request has no id from the server.", true);
      return false;
    }
    try {
      await revokeLegalDocumentRequest(id, requestId);
      await refreshCaseDocumentRequest(id);
      toast("Document request revoked");
      return true;
    } catch (error) {
      reportFailure(error, "The document request could not be revoked.");
      return false;
    }
  }, [refreshCaseDocumentRequest, reportFailure, toast]);

  const decideEscalation = useCallback(async (id, status) => {
    try {
      return applyResponse(await decideLegalEscalation(id, status), `Escalation ${status.toLowerCase()}`);
    } catch (error) {
      return fail(error);
    }
  }, [applyResponse, fail]);

  const ws = WORKSPACES[wsType];
  const current = cases.find((item) => item.id === selectedId) || null;

  const value = {
    user: me,
    wsType,
    ws,
    cases,
    current,
    loading,
    loadError,
    reloadCases,
    selectCase,
    modal,
    openModal,
    closeModal,
    toastMsg,
    toast,
    clientUploadTypes,
    setDocStatus,
    addDocument,
    sendDocumentRequest,
    sendAdditionalDocumentRequest,
    sendResubmissionDocumentRequest,
    revokeDocumentRequest,
    loadDocumentFile,
    setChecklistItem,
    recordDecision,
    resubmit,
    saveFinance,
    requestEscalation,
    decideEscalation,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

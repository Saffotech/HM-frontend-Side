import { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import { formatDate } from "../../../shared/utils/formatDate";
import { useLegalFinance } from "../context/LegalFinanceContext";
import StatusBadge from "./StatusBadge";
import useDocActions from "../hooks/useDocActions";
import { DocPreviewModal, UploadDocModal } from "./DocModals";
import DocumentRequestStatus from "./DocumentRequestStatus";
import RequestDocumentsModal from "./RequestDocumentsModal";
import AdditionalDocumentsModal from "./AdditionalDocumentsModal";
import ResubmissionDocumentsModal from "./ResubmissionDocumentsModal";
import { caseIsDecided } from "../../../shared/api/legalCaseModel";
import { checklistRows, isLegalDone } from "../utils/caseHelpers";
import { hasPriorDocumentRequest, issueDocuments } from "../utils/documentRequest";
import { CHECKLIST_OPTIONS } from "../utils/status";

function DocumentReviewControls({ c, document, index, locked }) {
  const { setDocStatus, setChecklistItem } = useLegalFinance();
  const checklistItem = checklistRows(c).find((item) => item.category === document.t || item.t === document.t);
  const [note, setNote] = useState(checklistItem?.n || document.remarks || "");

  useEffect(() => {
    setNote(checklistItem?.n || document.remarks || "");
  }, [checklistItem?.id, checklistItem?.n, document.remarks]);

  const status = document.s === "Verified"
    ? "Verified"
    : document.s === "Changes Requested"
      ? "Issue Found"
      : "Pending";

  const updateStatus = async (value) => {
    if (value === "Pending") return;
    const documentStatus = value === "Verified" ? "Verified" : "Changes Requested";
    const remarks = documentStatus === "Changes Requested" ? note : "";
    const saved = await setDocStatus(c.id, index, documentStatus, remarks);
    if (saved && checklistItem?.source === "checklist") {
      await setChecklistItem(c.id, checklistItem.clIndex, {
        s: value,
        n: note,
      });
    }
  };

  const saveNote = () => {
    if (locked || checklistItem?.source !== "checklist" || note === (checklistItem.n || "")) return;
    setChecklistItem(c.id, checklistItem.clIndex, { s: checklistItem.s, n: note });
  };

  return (
    <div className="lf-doc-review-tools">
      <select aria-label={`Review status for ${document.n}`} value={status} disabled={locked || document.isCurrent === false} onChange={(event) => updateStatus(event.target.value)}>
        {CHECKLIST_OPTIONS.filter((option) => option !== "Not applicable").map((option) => (
          <option key={option} value={option} disabled={option === "Pending" && status !== "Pending"}>{option}</option>
        ))}
      </select>
      <input
        aria-label={`Reviewer note for ${document.n}`}
        placeholder="Reviewer note"
        title={note || "Reviewer note"}
        value={note}
        disabled={locked || document.isCurrent === false}
        onChange={(event) => setNote(event.target.value)}
        onBlur={saveNote}
      />
    </div>
  );
}

export default function DocsCard({ c }) {
  const { openModal } = useLegalFinance();
  const { downloadIndex } = useDocActions();
  const locked = !c.id || caseIsDecided(c.st);
  const priorRequest = hasPriorDocumentRequest(c);
  const issues = issueDocuments(c);
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="row" style={{ marginBottom: 0 }}>
          <h2 style={{ margin: 0 }}>1. Documents</h2>
          {c.id && <StatusBadge status={isLegalDone(c) ? "Done" : "Pending"} />}
        </span>
        <span className="row" style={{ marginBottom: 0 }}>
          <button className="btn" type="button" disabled={!c.docs.length} onClick={() => downloadIndex(c)}>Download all</button>
          <button className="btn sm" type="button" disabled={locked} onClick={() => openModal(<UploadDocModal caseId={c.id} />)}>Upload on behalf</button>
          {issues.length ? (
            <button
              className="btn"
              type="button"
              disabled={locked}
              onClick={() => openModal(<ResubmissionDocumentsModal caseId={c.id} />, { wide: true })}
            >
              Request fixes
            </button>
          ) : null}
          {priorRequest ? (
            <button
              className="btn p"
              type="button"
              disabled={locked}
              onClick={() => openModal(<AdditionalDocumentsModal caseId={c.id} />, { wide: true })}
            >
              Additional request
            </button>
          ) : (
            <button
              className="btn p"
              type="button"
              disabled={locked}
              onClick={() => openModal(<RequestDocumentsModal caseId={c.id} />, { wide: true })}
            >
              Request documents
            </button>
          )}
        </span>
      </div>
      {c.id ? <DocumentRequestStatus c={c} showLink /> : null}
      <div className="tw">
        <table className="lf-fixed lf-docs">
          <colgroup>
            <col className="c-doc" /><col className="c-cat" /><col className="c-by" />
            <col className="c-date" /><col className="c-st" /><col className="c-act" />
          </colgroup>
          <thead>
            <tr><th>Document</th><th>Category</th><th>Uploaded by</th><th>Date</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {!c.docs.length && (
              <tr><td colSpan={6} className="mu">{c.id ? "No documents uploaded." : "No legal case is open."}</td></tr>
            )}
            {c.docs.map((d, i) => (
              <tr key={d.id ?? i} className={d.isCurrent === false ? "is-superseded" : undefined}>
                <td>
                  <span className="lf-doc-text" title={d.n}>{d.n}</span>
                  {d.isCurrent === false ? <span className="mu"> (superseded)</span> : null}
                </td>
                <td><span className="lf-doc-text" title={d.t}>{d.t}</span></td>
                <td><span className="lf-doc-text" title={d.by}>{d.by}</span></td>
                <td className="lf-date" title={formatDate(d.d)}>{formatDate(d.d)}</td>
                <td><StatusBadge status={d.s} /></td>
                <td>
                  <div className="ab">
                    <button className="btn sm" type="button" onClick={() => openModal(<DocPreviewModal caseId={c.id} index={i} />)}><Eye size={14} aria-hidden="true" /> Preview</button>
                    <DocumentReviewControls c={c} document={d} index={i} locked={locked} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

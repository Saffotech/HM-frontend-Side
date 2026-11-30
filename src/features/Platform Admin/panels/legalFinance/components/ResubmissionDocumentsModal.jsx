import { useEffect, useMemo, useRef, useState } from "react";
import { useLegalFinance } from "../context/LegalFinanceContext";
import { ModalFrame } from "./ModalHost";
import {
  emailError,
  issueDocuments,
  requestRecipientEmail,
} from "../utils/documentRequest";

export default function ResubmissionDocumentsModal({ caseId }) {
  const { cases, closeModal, sendResubmissionDocumentRequest } = useLegalFinance();
  const current = cases.find((item) => item.id === caseId);
  const issues = useMemo(() => issueDocuments(current), [current]);
  const issueKey = issues.map((doc) => doc.id).join("|");
  const [email, setEmail] = useState(() => requestRecipientEmail(current));
  const [selected, setSelected] = useState(() => issues.map((doc) => doc.id));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [formError, setFormError] = useState("");
  const [confirmLiveRecipient, setConfirmLiveRecipient] = useState(false);

  useEffect(() => {
    const ids = issueKey ? issueKey.split("|").map(Number).filter((id) => Number.isFinite(id)) : [];
    setSelected((currentSelected) => {
      const kept = currentSelected.filter((id) => ids.includes(id));
      return kept.length ? kept : ids;
    });
  }, [issueKey]);

  if (!current) return null;

  const toggle = (id) => {
    setSelected((items) => (items.includes(id) ? items.filter((item) => item !== id) : [...items, id]));
    setFormError("");
  };

  const send = async () => {
    if (busyRef.current) return;
    const emailProblem = emailError(email);
    if (emailProblem) {
      setFormError(emailProblem);
      return;
    }
    if (!selected.length) {
      setFormError("Select at least one document with an issue.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setFormError("");
    const result = await sendResubmissionDocumentRequest(caseId, {
      email: email.trim(),
      confirmLiveRecipient,
      documentIds: selected,
    });
    busyRef.current = false;
    setBusy(false);
    if (result?.ok) {
      closeModal();
      return;
    }
    if (result?.needsRecipientConfirm) {
      setConfirmLiveRecipient(true);
      setFormError(`${result.message} Confirm the live lead email below, then send again.`);
      return;
    }
    if (result?.message) setFormError(result.message);
  };

  return (
    <ModalFrame
      title="Request document fixes"
      actions={(
        <button className="btn p" type="button" disabled={busy || !issues.length || !selected.length} onClick={send}>
          {busy ? "Sending…" : "Send Resubmission Request"}
        </button>
      )}
    >
      <section className="lf-request-sec">
        <label htmlFor="lf-resubmission-email">Confirm recipient email</label>
        <input
          id="lf-resubmission-email"
          type="email"
          autoComplete="email"
          value={email}
          disabled={busy}
          onChange={(event) => {
            setEmail(event.target.value);
            setConfirmLiveRecipient(false);
            setFormError("");
          }}
        />
        {confirmLiveRecipient ? (
          <label className="lf-request-confirm">
            <input
              type="checkbox"
              checked={confirmLiveRecipient}
              disabled={busy}
              onChange={(event) => setConfirmLiveRecipient(event.target.checked)}
            />
            Confirm the live lead email matches this recipient before sending
          </label>
        ) : null}
      </section>

      <section className="lf-request-sec">
        <h3>Documents with issues</h3>
        {issues.length ? (
          <div className="lf-request-cats">
            {issues.map((doc) => (
              <div key={doc.id} className="lf-request-cat">
                <div className="lf-request-cat-content">
                  <div className="lf-request-cat-head">
                    <input
                      type="checkbox"
                      checked={selected.includes(doc.id)}
                      disabled={busy}
                      onChange={() => toggle(doc.id)}
                    />
                    <b>{doc.t || "Document"}</b>
                    <span className="lf-request-flag">Issue Found</span>
                  </div>
                  <span className="mu">
                    {doc.n || "Uploaded file"}
                    {doc.remarks ? ` — ${doc.remarks}` : ""}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mu">
            No documents currently have issues. Mark a document as Issue Found first, then request the fix.
          </p>
        )}
      </section>

      {formError ? <p className="err" role="alert">{formError}</p> : null}
    </ModalFrame>
  );
}

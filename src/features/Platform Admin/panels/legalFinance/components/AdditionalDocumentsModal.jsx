import { useMemo, useRef, useState } from "react";
import { useLegalFinance } from "../context/LegalFinanceContext";
import { ModalFrame } from "./ModalHost";
import {
  categoryHasAcceptedDocument,
  emailError,
  expectationFromDocumentType,
  matchingCurrentDocuments,
  requestRecipientEmail,
  selectedAdditionalCodes,
} from "../utils/documentRequest";
import { isIssueDocument } from "../utils/checklistMap";

export default function AdditionalDocumentsModal({ caseId }) {
  const { cases, clientUploadTypes, closeModal, sendAdditionalDocumentRequest } = useLegalFinance();
  const current = cases.find((item) => item.id === caseId);
  const types = useMemo(
    () => (clientUploadTypes || []).map(expectationFromDocumentType).filter((item) => item.code),
    [clientUploadTypes],
  );
  const [email, setEmail] = useState(() => requestRecipientEmail(current));
  const [selected, setSelected] = useState([]);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [formError, setFormError] = useState("");
  const [confirmLiveRecipient, setConfirmLiveRecipient] = useState(false);

  if (!current) return null;

  const toggle = (code) => {
    setSelected((items) => (items.includes(code) ? items.filter((item) => item !== code) : [...items, code]));
    setFormError("");
  };

  const send = async () => {
    if (busyRef.current) return;
    const emailProblem = emailError(email);
    if (emailProblem) {
      setFormError(emailProblem);
      return;
    }
    const codes = selectedAdditionalCodes(selected);
    if (!codes.length) {
      setFormError("Select at least one document category.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setFormError("");
    const result = await sendAdditionalDocumentRequest(caseId, {
      codes,
      email: email.trim(),
      confirmLiveRecipient,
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
      title="Request additional documents"
      actions={(
        <button className="btn p" type="button" disabled={busy || !types.length || !selected.length} onClick={send}>
          {busy ? "Sending…" : "Send Additional Request"}
        </button>
      )}
    >
      <section className="lf-request-sec">
        <label htmlFor="lf-additional-email">Confirm recipient email</label>
        <input
          id="lf-additional-email"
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
        <h3>Document categories</h3>
        <p className="mu">
          Select the categories to include. This sends category codes only and does not request fixes for documents already marked Issue Found.
        </p>
        {types.length ? (
          <div className="lf-request-cats">
            {types.map((item) => {
              const accepted = categoryHasAcceptedDocument(current, item.value || item.label, clientUploadTypes);
              const issue = matchingCurrentDocuments(current, item.value || item.label, clientUploadTypes)
                .some((doc) => isIssueDocument(doc));
              return (
                <label key={item.code} className="lf-request-cat">
                  <input
                    type="checkbox"
                    checked={selected.includes(item.code)}
                    disabled={busy}
                    onChange={() => toggle(item.code)}
                  />
                  <span>
                    <b>{item.label}</b>
                    <span className="mu">
                      {item.requirement}
                      {item.explanation ? ` — ${item.explanation}` : ""}
                    </span>
                    {issue && !accepted ? <span className="lf-request-flag">Issue Found</span> : null}
                    {accepted ? <span className="mu">A current file is already on this case.</span> : null}
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
          <p className="mu">No active client-upload document types are available.</p>
        )}
      </section>

      {formError ? <p className="err" role="alert">{formError}</p> : null}
    </ModalFrame>
  );
}

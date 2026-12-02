import { useRef, useState } from "react";
import { useLegalFinance } from "../context/LegalFinanceContext";
import { ModalFrame } from "./ModalHost";
import { formatPersonName } from "@/shared/utils/formatPersonName";
import {
  emailError,
  expectationFromDocumentType,
  requestRecipientEmail,
} from "../utils/documentRequest";

export default function RequestDocumentsModal({ caseId }) {
  const { cases, clientUploadTypes, closeModal, sendDocumentRequest } = useLegalFinance();
  const current = cases.find((item) => item.id === caseId);
  const [email, setEmail] = useState(() => requestRecipientEmail(current));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [formError, setFormError] = useState("");
  const [confirmLiveRecipient, setConfirmLiveRecipient] = useState(false);

  if (!current) return null;

  const types = (clientUploadTypes || []).map(expectationFromDocumentType);
  const activeRequest = isActiveRequest(current);

  const send = async () => {
    if (busyRef.current) return;
    if (activeRequest) {
      setFormError("An active document request already exists. Revoke it before sending a new initial request.");
      return;
    }
    const emailProblem = emailError(email);
    if (emailProblem) {
      setFormError(emailProblem);
      return;
    }
    if (!types.length) {
      setFormError("No active client-upload document types are configured.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setFormError("");
    const result = await sendDocumentRequest(caseId, {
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
      title="Request documents"
      actions={(
        <button className="btn p" type="button" disabled={busy || !types.length || activeRequest} onClick={send}>
          {busy ? "Sending…" : "Send Document Request"}
        </button>
      )}
    >
      <section className="lf-request-sec">
        <h3>Hospital information</h3>
        <dl className="lf-request-facts lf-request-facts--modal">
          <div><dt>Hospital name</dt><dd>{current.crm?.hospitalName || current.h || "—"}</dd></div>
          <div><dt>Hospital email</dt><dd>{current.crm?.hospitalEmail || "—"}</dd></div>
          <div><dt>Contact person</dt><dd>{formatPersonName(current.crm?.contactPerson) || "—"}</dd></div>
          <div><dt>Contact email</dt><dd>{current.crm?.contactEmail || "—"}</dd></div>
        </dl>
        <label htmlFor="lf-request-email">Recipient email</label>
        <input
          id="lf-request-email"
          type="email"
          autoComplete="email"
          value={email}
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
              onChange={(event) => setConfirmLiveRecipient(event.target.checked)}
            />
            Confirm the live lead email matches this recipient before sending
          </label>
        ) : null}
      </section>

      <section className="lf-request-sec">
        <h3>Documents to request</h3>
        {types.length ? (
          <div className="lf-request-docs">
            {types.map((item) => (
              <article key={item.code || item.value} className="lf-request-doc">
                <div>
                  <b>{item.label}</b>
                  {item.explanation ? <span className="mu">{item.explanation}</span> : null}
                </div>
                <span className={`lf-request-flag${item.requirement === "Optional" ? " is-optional" : ""}`}>
                  {item.requirement}
                </span>
              </article>
            ))}
          </div>
        ) : (
          <p className="mu">No active client-upload document types are available.</p>
        )}
      </section>

      {activeRequest ? (
        <p className="err" role="alert">
          An active document request already exists for this case. Revoke it before sending another initial request.
        </p>
      ) : null}
      {formError ? <p className="err" role="alert">{formError}</p> : null}
    </ModalFrame>
  );
}

function isActiveRequest(current) {
  const status = String(current?.documentRequest?.status || "").toLowerCase();
  return status === "sent" || status === "active" || status === "partially_received" || status === "partial";
}

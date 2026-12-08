import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, User } from 'lucide-react';
import NurseLayout from '@/features/nurse/components/NurseLayout';
import NurseNoteFormFields from '@/features/nurse/components/NurseNoteFormFields';
import { noteToForm } from '@/features/nurse/utils/nurseNoteFields';
import { useNursePermission } from '@/features/nurse/hooks/useNursePermission';
import { useAuth } from '@/shared/hooks/useAuth';
import { QueryFeedback } from '@/shared/components/common';
import { formatPatientIdDisplay } from '@/shared/api/mappers/nurseMapper';
import { useNurseNoteQuery, useUpdateNoteMutation } from '@/shared/hooks/queries/useNurseQuery';
import { toast } from '@/shared/utils/toast';
import { formatPersonName } from '@/shared/utils/formatPersonName';

export default function NurseEditNotePage() {
  const { noteId } = useParams();
  const navigate = useNavigate();
  const { refreshPermissions } = useAuth();
  const canUpdateNotes = useNursePermission('nurse_notes:update');
  const [permReady, setPermReady] = useState(false);
  const { data: note, isLoading, isError, error, refetch } = useNurseNoteQuery(noteId);
  const updateMut = useUpdateNoteMutation(noteId);
  const [form, setForm] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refreshPermissions?.();
      } finally {
        if (!cancelled) setPermReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshPermissions]);

  useEffect(() => {
    if (note) {
      setForm(noteToForm(note));
    }
  }, [note]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const onSubmit = (e) => {
    e.preventDefault();
    if (!canUpdateNotes) {
      toast.error('You do not have permission to update notes.');
      return;
    }
    updateMut.mutate(form, {
      onSuccess: (updated) => {
        toast.success('Note updated');
        const nextId = updated?.id ?? noteId;
        navigate(`/nurse/notes/${nextId}`);
      },
      onError: (err) => toast.error(err?.message || 'Failed to update note'),
    });
  };

  const createdAt = note?.created_at ? new Date(note.created_at).toLocaleString() : '—';
  const blockByPermission = permReady && !canUpdateNotes;

  return (
    <NurseLayout>
      <div className="nurse-page">
        <QueryFeedback
          isLoading={isLoading || !permReady}
          isError={isError}
          error={error}
          onRetry={refetch}
        >
          {!note ? (
            <div className="nurse-alert nurse-alert--error">Note not found.</div>
          ) : blockByPermission ? (
            <div className="nurse-alert nurse-alert--error">You do not have permission to update notes.</div>
          ) : !form ? (
            <div className="nurse-card nurse-card--padded nurse-vital-detail__loading">Preparing form…</div>
          ) : (
            <div className="nurse-note-detail">
              <div className="nurse-vital-detail__top">
                <div className="nurse-vital-detail__identity">
                  <div className="nurse-note-detail__avatar" aria-hidden>
                    <User size={28} />
                  </div>
                  <div>
                    <h1 className="nurse-vital-detail__name">{formatPersonName(note.patient_name) || 'Unknown Patient'}</h1>
                    <p className="nurse-vital-detail__meta-line">
                      <span>Patient ID: <strong>{formatPatientIdDisplay(note)}</strong></span>
                      <span className="nurse-vital-detail__dot" aria-hidden>·</span>
                      <span>Bed: <strong>{note.bed_number || '—'}</strong></span>
                    </p>
                  </div>
                </div>
                <div className="nurse-vital-detail__actions">
                  <button type="button" className="nurse-btn nurse-btn--secondary" onClick={() => navigate(-1)}>
                    <ArrowLeft size={16} />
                    Back
                  </button>
                </div>
              </div>

              <div className="nurse-vital-detail__info-bar nurse-card nurse-card--padded">
                <div className="nurse-vital-detail__info-item">
                  <Calendar size={18} aria-hidden />
                  <div>
                    <span className="nurse-vital-detail__info-label">Last Updated</span>
                    <span className="nurse-vital-detail__info-value">{createdAt}</span>
                  </div>
                </div>
                <div className="nurse-vital-detail__info-item">
                  <User size={18} aria-hidden />
                  <div>
                    <span className="nurse-vital-detail__info-label">Recorded By</span>
                    <span className="nurse-vital-detail__info-value">
                      {note.created_by || formatPersonName(note.nurse_name) || formatPersonName(note.created_by_name) || '—'}
                    </span>
                  </div>
                </div>
              </div>

              <section className="nurse-vital-detail__section">
                <h2 className="nurse-vital-detail__section-title">Update Nursing Note</h2>
                <form className="nurse-clinical-panel nurse-card nurse-card--padded" onSubmit={onSubmit}>
                  <NurseNoteFormFields form={form} onChange={set} idPrefix="note" voiceInputEnabled />
                  <div className="nurse-form-actions">
                    <button type="button" className="nurse-btn nurse-btn--secondary" onClick={() => navigate(-1)}>
                      Cancel
                    </button>
                    <button type="submit" className="nurse-btn nurse-btn--primary" disabled={updateMut.isPending}>
                      {updateMut.isPending ? 'Updating…' : 'Update Note'}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
        </QueryFeedback>
      </div>
    </NurseLayout>
  );
}

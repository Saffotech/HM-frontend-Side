import { Eraser } from 'lucide-react';
import { NurseClinicalFieldShell } from '@/features/nurse/components/NurseClinicalFieldCard';
import { NOTE_FIELDS } from '@/features/nurse/utils/nurseNoteFields';
import VoiceInput from '@/shared/components/voice/VoiceInput';

function appendTranscript(currentText, transcript) {
  const existing = String(currentText || '');
  const incoming = String(transcript || '').trim();
  if (!incoming) return existing;
  const needsSpace = existing.length > 0
    && !/\s$/.test(existing)
    && !/^[,.;:!?]/.test(incoming);
  return `${existing}${needsSpace ? ' ' : ''}${incoming}`;
}

export default function NurseNoteFormFields({ form, onChange, idPrefix = 'note', voiceInputEnabled = false }) {
  return (
    <div className="nurse-clinical-fields nurse-clinical-fields--grid nurse-clinical-fields--notes">
      {voiceInputEnabled ? (
        <p className="nurse-note-voice-privacy">
          Voice input is provided by your browser; audio may be processed by its speech service. Use only under your hospital’s approved privacy practices.
        </p>
      ) : null}
      {NOTE_FIELDS.map(({ key, label, icon: Icon, accent, placeholder }) => (
        <NurseClinicalFieldShell
          key={key}
          accent={accent}
          icon={Icon}
          label={label}
          headerActions={voiceInputEnabled ? (
            <VoiceInput
              label={label}
              onTranscript={(transcript) => onChange(key, appendTranscript(form[key], transcript))}
            />
          ) : null}
          onClear={() => onChange(key, '')}
          clearDisabled={!form[key]}
          clearContent={
            <>
              <Eraser size={14} />
              Clear
            </>
          }
        >
          <textarea
            id={`${idPrefix}-${key}`}
            rows={5}
            className="nurse-textarea nurse-clinical-field__input nurse-clinical-field__input--notes"
            placeholder={placeholder}
            value={form[key]}
            onChange={(e) => onChange(key, e.target.value)}
          />
        </NurseClinicalFieldShell>
      ))}
    </div>
  );
}

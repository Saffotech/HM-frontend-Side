import { Mic, MicOff } from 'lucide-react';
import useSpeechRecognition from '@/shared/hooks/useSpeechRecognition';
import './VoiceInput.css';

/** Reusable microphone control that emits final speech transcripts to its caller. */
export default function VoiceInput({ label, onTranscript, language = 'en-IN', className = '' }) {
  const { supported, listening, error, start, stop } = useSpeechRecognition({ language, onTranscript });
  const buttonLabel = listening
    ? `Stop English voice input for ${label}`
    : `Speak in English for ${label}`;

  return (
    <span className={`voice-input${listening ? ' voice-input--listening' : ''}${className ? ` ${className}` : ''}`}>
      <span className="voice-input__control">
        <button
          type="button"
          className="voice-input__button"
          onClick={listening ? () => stop(false) : start}
          disabled={!supported}
          aria-label={buttonLabel}
          title={supported ? `${buttonLabel} (English - India)` : 'Voice input is not supported in this browser'}
          aria-pressed={listening}
        >
          {listening ? <MicOff size={15} aria-hidden /> : <Mic size={15} aria-hidden />}
        </button>
        {listening ? <span className="voice-input__status" role="status"><i aria-hidden="true" />Listening…</span> : null}
      </span>
      {error ? <span className="voice-input__error" role="status">{error}</span> : null}
      {!supported && !error ? <span className="voice-input__error" role="status">Voice input needs a supported version of Chrome or Edge.</span> : null}
    </span>
  );
}

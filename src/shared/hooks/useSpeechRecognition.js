import { useCallback, useEffect, useRef, useState } from 'react';

let activeController = null;

function recognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function recognitionErrorMessage(code) {
  const messages = {
    'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser settings.',
    'service-not-allowed': 'The browser speech service is unavailable or not allowed.',
    'audio-capture': 'No microphone was found. Check your microphone and try again.',
    network: 'The speech service could not connect. Check your connection and try again.',
    'no-speech': 'No speech was detected. Try speaking a little closer to the microphone.',
    'language-not-supported': 'English (India) speech recognition is not available in this browser.',
  };
  return messages[code] || 'Voice input stopped unexpectedly. Please try again.';
}

/** Browser Web Speech API wrapper. Only final English transcript segments are emitted. */
export default function useSpeechRecognition({ language = 'en-IN', onTranscript }) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recognitionRef = useRef(null);
  const controllerRef = useRef(null);
  const activeRef = useRef(false);
  const callbackRef = useRef(onTranscript);

  useEffect(() => {
    callbackRef.current = onTranscript;
  }, [onTranscript]);

  const stop = useCallback((discard = false) => {
    controllerRef.current?.stop(discard);
  }, []);

  const start = useCallback(() => {
    if (activeRef.current) return;

    const SpeechRecognition = recognitionConstructor();
    if (!SpeechRecognition) {
      setError('Voice input is not supported in this browser. Use a supported version of Chrome or Edge.');
      return;
    }

    if (activeController && activeController !== controllerRef.current) {
      activeController.stop(true);
    }

    let recognition;
    try {
      recognition = new SpeechRecognition();
    } catch {
      setError('Voice input could not be started in this browser.');
      return;
    }

    const controller = {
      stop: (discard = false) => {
        if (discard) controller.discardResults = true;
        if (activeRef.current) {
          activeRef.current = false;
          setListening(false);
        }
        if (recognitionRef.current === recognition) recognitionRef.current = null;
        if (activeController === controller) activeController = null;
        try {
          recognition.stop();
        } catch {
          try { recognition.abort(); } catch { /* Recognition may already be stopped. */ }
        }
      },
      discardResults: false,
    };
    const processedFinalIndexes = new Set();

    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
      if (recognitionRef.current !== recognition || !activeRef.current) return;
      setError('');
      setListening(true);
    };

    recognition.onresult = (event) => {
      if (controller.discardResults) return;
      const firstNewResult = Number.isInteger(event.resultIndex) ? event.resultIndex : 0;
      for (let index = firstNewResult; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (!result?.isFinal || processedFinalIndexes.has(index)) continue;
        processedFinalIndexes.add(index);
        const transcript = String(result[0]?.transcript || '').trim();
        if (transcript) callbackRef.current?.(transcript);
      }
    };

    recognition.onerror = (event) => {
      activeRef.current = false;
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      if (activeController === controller) activeController = null;
      setListening(false);
      if (!controller.discardResults && event.error !== 'aborted') {
        setError(recognitionErrorMessage(event.error));
      }
    };

    recognition.onend = () => {
      const endedUnexpectedly = activeRef.current;
      activeRef.current = false;
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      if (activeController === controller) activeController = null;
      setListening(false);
      if (endedUnexpectedly) setError('Voice input disconnected. Tap the microphone to start again.');
    };

    recognitionRef.current = recognition;
    controllerRef.current = controller;
    activeController = controller;
    activeRef.current = true;
    setError('');
    try {
      recognition.start();
    } catch {
      activeRef.current = false;
      recognitionRef.current = null;
      controllerRef.current = null;
      if (activeController === controller) activeController = null;
      setListening(false);
      setError('Voice input could not be started. Try again in a moment.');
    }
  }, [language]);

  useEffect(() => () => {
    const controller = controllerRef.current;
    if (!controller) return;
    activeRef.current = false;
    controller.stop(true);
    controllerRef.current = null;
  }, []);

  const supported = Boolean(recognitionConstructor());

  return { supported, listening, error, start, stop };
}

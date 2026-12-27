import { useCallback, useEffect, useRef, useState } from 'react';
import { isSpeechRecognitionSupported } from '../utils/voiceParser';

export type SpeechLang = 'te-IN' | 'en-IN' | 'en-US';

interface UseSpeechInputOptions {
  lang: SpeechLang;
  continuous?: boolean;
  onFinalTranscript: (transcript: string) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onresult: ((ev: {
    resultIndex: number;
    results: ArrayLike<{
      isFinal: boolean;
      0: { transcript: string; confidence: number };
    }>;
  }) => void) | null;
}

export function useSpeechInput({
  lang,
  continuous = false,
  onFinalTranscript,
}: UseSpeechInputOptions) {
  const supported = isSpeechRecognitionSupported();
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const wantListeningRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;
  const continuousRef = useRef(continuous);
  continuousRef.current = continuous;
  const langRef = useRef(lang);
  langRef.current = lang;

  const stop = useCallback(() => {
    wantListeningRef.current = false;
    setIsListening(false);
    setInterimText('');
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // ignore if already stopped
      }
      recRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    if (!supported) {
      setError('Voice input needs Chrome or Edge (Web Speech API).');
      return;
    }
    setError(null);
    wantListeningRef.current = true;

    const w = window as unknown as Record<string, new () => SpeechRecognitionInstance>;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;

    if (recRef.current) {
      try {
        recRef.current.abort();
      } catch {
        // ignore
      }
    }

    const recognition = new Ctor();
    recognition.lang = langRef.current;
    recognition.continuous = continuousRef.current;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
    };

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? '';
        if (res.isFinal) {
          const clean = text.trim();
          if (clean) {
            onFinalRef.current(clean);
          }
          setInterimText('');
        } else {
          interim += text;
        }
      }
      setInterimText(interim.trim());
    };

    recognition.onerror = (ev) => {
      if (ev.error === 'no-speech') {
        return; // harmless pause
      }
      if (ev.error === 'aborted') {
        return;
      }
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setError('Microphone permission denied. Allow mic access in browser bar.');
        wantListeningRef.current = false;
        setIsListening(false);
        return;
      }
      setError(`Voice error: ${ev.error}`);
    };

    recognition.onend = () => {
      setInterimText('');
      if (wantListeningRef.current && continuousRef.current) {
        // Restart seamlessly for hands-free continuous dictation
        try {
          recognition.lang = langRef.current;
          recognition.start();
        } catch {
          setIsListening(false);
          wantListeningRef.current = false;
        }
      } else {
        setIsListening(false);
        wantListeningRef.current = false;
      }
    };

    recRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setError('Could not start microphone. Try again.');
      setIsListening(false);
      wantListeningRef.current = false;
    }
  }, [supported]);

  const toggle = useCallback(() => {
    if (isListening || wantListeningRef.current) {
      stop();
    } else {
      start();
    }
  }, [isListening, start, stop]);

  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      if (recRef.current) {
        try {
          recRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return {
    supported,
    isListening,
    interimText,
    error,
    setError,
    start,
    stop,
    toggle,
  };
}

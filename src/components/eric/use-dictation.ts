"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// The Web Speech API is not in TypeScript's DOM types: only what this hook uses.
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionClass = new () => Recognition;

const recognitionClass = () => {
  const speech = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return speech.SpeechRecognition ?? speech.webkitSpeechRecognition;
};

/** Browser dictation in French: onText gets the whole transcript so far each time it changes. The browser, not this site, handles the audio. */
export function useDictation(onText: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);

  useEffect(() => { onTextRef.current = onText; }, [onText]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- window is only readable after mount (no hydration mismatch).
    setSupported(Boolean(recognitionClass()));
    return () => recognitionRef.current?.abort();
  }, []);

  const start = useCallback(() => {
    const Klass = recognitionClass();
    if (!Klass || recognitionRef.current) return;
    const recognition = new Klass();
    recognition.lang = "fr-FR";
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = (event) => onTextRef.current(Array.from(event.results, (result) => result[0].transcript).join(""));
    recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      setError(event.error === "not-allowed" ? "Micro refusé : autorisez-le dans votre navigateur." : "Dictée indisponible pour le moment.");
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };
    recognitionRef.current = recognition;
    setError(null);
    setListening(true);
    recognition.start();
  }, []);

  /** Ends listening and keeps the last words. */
  const stop = useCallback(() => recognitionRef.current?.stop(), []);
  /** Ends listening and drops pending words (on send: they must not refill the emptied field). */
  const cancel = useCallback(() => recognitionRef.current?.abort(), []);

  return { supported, listening, error, start, stop, cancel };
}


import {
  useRef,
  useState,
  useCallback,
  useEffect
} from 'react';


export function useSpeechRecognition() {

  const recognitionRef = useRef(null);

  const restartTimerRef = useRef(null);

  const shouldListenRef = useRef(false);

  const runningRef = useRef(false);

  const startingRef = useRef(false);

  const finalTranscriptRef = useRef('');

  const interimTranscriptRef = useRef('');

  const sessionBaseRef = useRef('');

  const restartAttemptsRef = useRef(0);

  const disposedRef = useRef(false);


  const [transcript, setTranscript] =
    useState('');

  const [isListening, setIsListening] =
    useState(false);

  const [error, setError] =
    useState(null);

  const [supported] = useState(() =>

    typeof window !== 'undefined' &&

    Boolean(
      window.SpeechRecognition ||
      window.webkitSpeechRecognition
    )

  );


  const clearRestart = useCallback(() => {

    if (restartTimerRef.current !== null) {

      clearTimeout(restartTimerRef.current);

      restartTimerRef.current = null;

    }

  }, []);


  const getTranscript = useCallback(() => {

    return [

      finalTranscriptRef.current,

      interimTranscriptRef.current

    ]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

  }, []);


  const scheduleRestart = useCallback(
    (delay = 350) => {

      clearRestart();

      if (
        !shouldListenRef.current ||
        disposedRef.current
      ) {

        return;

      }

      restartTimerRef.current = setTimeout(() => {

        restartTimerRef.current = null;

        if (
          !shouldListenRef.current ||
          disposedRef.current ||
          runningRef.current ||
          startingRef.current ||
          !recognitionRef.current
        ) {

          return;

        }

        if (restartAttemptsRef.current >= 5) {

          shouldListenRef.current = false;

          setIsListening(false);

          setError(
            'Live speech recognition stopped. ' +
            'Please check your microphone or try again.'
          );

          return;

        }

        restartAttemptsRef.current += 1;

        sessionBaseRef.current =
          finalTranscriptRef.current;

        try {

          startingRef.current = true;

          recognitionRef.current.start();

        } catch (err) {

          startingRef.current = false;

          console.warn(
            '[InterviewAI] Recognition restart failed:',
            err.name
          );

          scheduleRestart(1000);

        }

      }, delay);

    },
    [clearRestart]
  );


  useEffect(() => {

    disposedRef.current = false;

    const SpeechRecognition =

      window.SpeechRecognition ||

      window.webkitSpeechRecognition;

    if (!SpeechRecognition) return;


    const recognition = new SpeechRecognition();

    recognition.continuous = true;

    recognition.interimResults = true;

    recognition.lang = 'en-IN';

    recognition.maxAlternatives = 1;


    recognition.onstart = () => {

      if (disposedRef.current) return;

      startingRef.current = false;

      runningRef.current = true;

      if (!shouldListenRef.current) {

        try {

          recognition.stop();

        } catch {
          // Recognition already stopped.
        }

        return;

      }

      setIsListening(true);

      setError(null);

    };


    recognition.onresult = (event) => {

      if (disposedRef.current) return;

      let final = sessionBaseRef.current;

      let interim = '';

      // Rebuild the current recognition session.
      // Do not repeatedly append old final results.

      for (
        let i = 0;
        i < event.results.length;
        i++
      ) {

        const result = event.results[i];

        const text =
          result[0]?.transcript?.trim() || '';

        if (!text) continue;

        if (result.isFinal) {

          final += ` ${text}`;

        } else {

          interim += ` ${text}`;

        }

      }

      finalTranscriptRef.current =
        final.trim();

      interimTranscriptRef.current =
        interim.trim();

      restartAttemptsRef.current = 0;

      setTranscript(getTranscript());

    };


    recognition.onerror = (event) => {

      if (disposedRef.current) return;

      const errorCode = event.error;

      console.warn(
        '[InterviewAI] Speech recognition:',
        errorCode
      );

      // Temporary errors are handled by onend.

      if (
        errorCode === 'no-speech' ||
        errorCode === 'network' ||
        errorCode === 'aborted'
      ) {

        return;

      }

      shouldListenRef.current = false;

      clearRestart();

      setIsListening(false);

      if (
        errorCode === 'not-allowed' ||
        errorCode === 'service-not-allowed'
      ) {

        setError(
          'Microphone or speech recognition permission denied.'
        );

      } else if (
        errorCode === 'audio-capture'
      ) {

        setError(
          'No working microphone was detected.'
        );

      } else {

        setError(
          `Speech recognition error: ${errorCode}`
        );

      }

    };


    recognition.onend = () => {

      if (disposedRef.current) return;

      runningRef.current = false;

      startingRef.current = false;

      // Preserve unfinished speech before restarting.

      finalTranscriptRef.current =
        getTranscript();

      interimTranscriptRef.current = '';

      setTranscript(
        finalTranscriptRef.current
      );

      if (shouldListenRef.current) {

        scheduleRestart(350);

      } else {

        setIsListening(false);

      }

    };


    recognitionRef.current = recognition;


    return () => {

      disposedRef.current = true;

      shouldListenRef.current = false;

      clearRestart();

      recognition.onstart = null;

      recognition.onresult = null;

      recognition.onerror = null;

      recognition.onend = null;

      try {

        recognition.abort();

      } catch {
        // Recognition already inactive.
      }

      recognitionRef.current = null;

      runningRef.current = false;

      startingRef.current = false;

    };

  }, [
    clearRestart,
    getTranscript,
    scheduleRestart
  ]);


  const startListening = useCallback(() => {

    if (!recognitionRef.current) {

      setError(
        'Browser speech recognition is unavailable.'
      );

      return;

    }

    if (shouldListenRef.current) return;

    clearRestart();

    finalTranscriptRef.current = '';

    interimTranscriptRef.current = '';

    sessionBaseRef.current = '';

    restartAttemptsRef.current = 0;

    setTranscript('');

    setError(null);

    shouldListenRef.current = true;

    if (
      runningRef.current ||
      startingRef.current
    ) {

      return;

    }

    scheduleRestart(0);

  }, [
    clearRestart,
    scheduleRestart
  ]);


  const stopListening = useCallback(() => {

    shouldListenRef.current = false;

    clearRestart();

    const capturedTranscript =
      getTranscript();

    try {

      if (
        recognitionRef.current &&
        (
          runningRef.current ||
          startingRef.current
        )
      ) {

        recognitionRef.current.stop();

      }

    } catch {
      // Recognition already stopped.
    }

    setIsListening(false);

    setTranscript(capturedTranscript);

    return capturedTranscript;

  }, [
    clearRestart,
    getTranscript
  ]);


  const resetTranscript = useCallback(() => {

    finalTranscriptRef.current = '';

    interimTranscriptRef.current = '';

    sessionBaseRef.current = '';

    setTranscript('');

  }, []);


  return {

    transcript,

    isListening,

    supported,

    error,

    startListening,

    stopListening,

    resetTranscript,

    getTranscript

  };

}


import {
  useRef,
  useState,
  useCallback,
  useEffect
} from 'react';


function getSupportedMime() {

  const types = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4'
  ];

  return types.find(type =>
    MediaRecorder.isTypeSupported(type)
  ) || '';

}


export function useAnswerRecorder() {

  const recorderRef = useRef(null);

  const completionRef = useRef(null);

  const mountedRef = useRef(true);

  const [isRecording, setIsRecording] =
    useState(false);

  const [error, setError] =
    useState(null);


  const startAnswerRecording = useCallback(
    (existingStream) => {

      setError(null);

      try {

        if (
          typeof MediaRecorder === 'undefined'
        ) {

          throw new Error(
            'Audio recording is not supported.'
          );

        }

        if (recorderRef.current) {

          throw new Error(
            'Previous answer recording is still pending.'
          );

        }

        if (!existingStream) {

          throw new Error(
            'Microphone stream is unavailable.'
          );

        }

        const audioTracks = existingStream
          .getAudioTracks()
          .filter(track =>
            track.readyState === 'live'
          );

        if (!audioTracks.length) {

          throw new Error(
            'No active microphone track found.'
          );

        }

        // Reuse the existing microphone stream.

        const audioStream = new MediaStream(
          audioTracks
        );

        const mimeType = getSupportedMime();

        const recorder = new MediaRecorder(

          audioStream,

          mimeType
            ? {
                mimeType,
                audioBitsPerSecond: 64000
              }
            : {
                audioBitsPerSecond: 64000
              }

        );

        const chunks = [];

        const startedAt = performance.now();

        let recordingError = null;

        let resolveCompletion;

        const completion = new Promise(resolve => {

          resolveCompletion = resolve;

        });


        recorder.ondataavailable = event => {

          if (event.data.size > 0) {

            chunks.push(event.data);

          }

        };


        recorder.onerror = event => {

          recordingError =
            event.error?.message ||
            'Answer audio recording failed.';

          if (mountedRef.current) {

            setError(recordingError);

            setIsRecording(false);

          }

          resolveCompletion(null);

        };


        recorder.onstop = () => {

          const durationSeconds =

            (performance.now() - startedAt) / 1000;

          const blob = new Blob(

            chunks,

            {
              type:
                recorder.mimeType ||
                chunks[0]?.type ||
                'audio/webm'
            }

          );

          if (mountedRef.current) {

            setIsRecording(false);

          }

          if (recordingError || blob.size === 0) {

            resolveCompletion(null);

            return;

          }

          resolveCompletion({

            blob,

            mimeType: blob.type,

            size: blob.size,

            durationSeconds: Number(
              durationSeconds.toFixed(2)
            )

          });

        };


        recorder.start(250);

        recorderRef.current = recorder;

        completionRef.current = completion;

        setIsRecording(true);

        return true;

      } catch (err) {

        setError(
          err.message ||
          'Unable to record answer audio.'
        );

        return false;

      }

    },
    []
  );


  const stopAnswerRecording = useCallback(
    async () => {

      const recorder = recorderRef.current;

      const completion = completionRef.current;

      if (!recorder || !completion) {

        return null;

      }

      let timeoutId;

      try {

        if (recorder.state !== 'inactive') {

          recorder.stop();

        }

        // Wait for the final audio chunk.
        // Prevent indefinite waiting on browser errors.

        const result = await Promise.race([

          completion,

          new Promise((_, reject) => {

            timeoutId = setTimeout(() => {

              reject(
                new Error(
                  'Audio recording finalization timed out.'
                )
              );

            }, 5000);

          })

        ]);

        return result;

      } catch (err) {

        if (mountedRef.current) {

          setError(err.message);

        }

        return null;

      } finally {

        clearTimeout(timeoutId);

        recorder.ondataavailable = null;

        recorder.onstop = null;

        recorder.onerror = null;

        if (recorderRef.current === recorder) {

          recorderRef.current = null;

          completionRef.current = null;

          if (mountedRef.current) {

            setIsRecording(false);

          }

        }

      }

    },
    []
  );


  const cancelAnswerRecording = useCallback(
    async () => {

      await stopAnswerRecording();

    },
    [stopAnswerRecording]
  );


  useEffect(() => {

    mountedRef.current = true;

    return () => {

      mountedRef.current = false;

      const recorder = recorderRef.current;

      if (
        recorder &&
        recorder.state !== 'inactive'
      ) {

        try {

          recorder.stop();

        } catch {
          // Recorder already stopped.
        }

      }

      recorderRef.current = null;

      completionRef.current = null;

      // Do not stop shared microphone tracks.
      // The main media recorder owns those tracks.

    };

  }, []);


  return {

    isRecording,

    error,

    startAnswerRecording,

    stopAnswerRecording,

    cancelAnswerRecording

  };

}

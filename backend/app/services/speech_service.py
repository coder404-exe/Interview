
import io
import re
import time
import logging

from threading import Lock

from faster_whisper import WhisperModel
from faster_whisper.audio import decode_audio


logger = logging.getLogger(__name__)


class SpeechService:

    MAX_AUDIO_BYTES = 15 * 1024 * 1024

    MAX_AUDIO_SECONDS = 300

    PAUSE_THRESHOLD = 0.8

    FILLER_WORDS = {
        "um",
        "uh",
        "erm",
        "ah",
        "hmm"
    }

    def __init__(self):

        self.model = None

        self.model_name = "base"

        self.device = "cpu"

        self.compute_type = "int8"

        self.model_lock = Lock()

        self.inference_lock = Lock()


    def load_model(self):

        if self.model is not None:

            return self.model

        with self.model_lock:

            if self.model is None:

                start = time.perf_counter()

                logger.info(
                    "Loading Faster Whisper Base on CPU"
                )

                self.model = WhisperModel(
                    self.model_name,
                    device=self.device,
                    compute_type=self.compute_type,
                    cpu_threads=4,
                    num_workers=1,
                    local_files_only=True
                )

                logger.info(
                    "Whisper loaded in %.2f seconds",
                    time.perf_counter() - start
                )

        return self.model


    @staticmethod
    def normalize_word(word):

        return re.sub(
            r"[^a-z']",
            "",
            word.lower()
        )


    def calculate_metrics(
        self,
        transcript,
        words,
        duration_seconds
    ):

        duration_seconds = max(
            0.0,
            float(duration_seconds)
        )

        word_count = len(
            transcript.split()
        )

        overall_wpm = (
            round(
                word_count * 60 / duration_seconds
            )
            if duration_seconds > 0
            else 0
        )

        filler_count = 0

        filler_words = set()

        pauses = []

        valid_words = []

        for word in words:

            normalized = self.normalize_word(
                word["word"]
            )

            if normalized in self.FILLER_WORDS:

                filler_count += 1

                filler_words.add(normalized)

            start_time = max(
                0.0,
                min(
                    float(word["start"]),
                    duration_seconds
                )
            )

            end_time = max(
                start_time,
                min(
                    float(word["end"]),
                    duration_seconds
                )
            )

            if end_time > start_time:

                valid_words.append({

                    "start": start_time,

                    "end": end_time

                })

        valid_words.sort(
            key=lambda word: word["start"]
        )

        speech_duration = None

        speech_span_wpm = None

        leading_silence = None

        trailing_silence = None

        total_pause_duration = None

        average_pause_duration = None

        pause_count = None

        if valid_words:

            first_word_start = (
                valid_words[0]["start"]
            )

            last_word_end = max(
                word["end"]
                for word in valid_words
            )

            speech_duration = max(
                0.0,
                last_word_end - first_word_start
            )

            leading_silence = first_word_start

            trailing_silence = max(
                0.0,
                duration_seconds - last_word_end
            )

            speech_span_wpm = (
                round(
                    word_count * 60
                    / speech_duration
                )
                if speech_duration > 0
                else None
            )

            previous_end = (
                valid_words[0]["end"]
            )

            for current_word in valid_words[1:]:

                gap = (
                    current_word["start"]
                    - previous_end
                )

                if gap >= self.PAUSE_THRESHOLD:

                    pauses.append({

                        "start": round(
                            previous_end, 3
                        ),

                        "end": round(
                            current_word["start"], 3
                        ),

                        "duration": round(gap, 3)

                    })

                previous_end = max(
                    previous_end,
                    current_word["end"]
                )

            pause_count = len(pauses)

            total_pause_duration = sum(
                pause["duration"]
                for pause in pauses
            )

            average_pause_duration = (
                total_pause_duration / pause_count
                if pause_count > 0
                else 0.0
            )

        filler_percentage = (
            round(
                filler_count / word_count * 100,
                2
            )
            if word_count > 0
            else 0.0
        )

        return {

            "wordCount": word_count,

            # Retained for frontend compatibility.
            "wpm": overall_wpm,

            "overallWpm": overall_wpm,

            "speechSpanWpm": speech_span_wpm,

            "fillerCount": filler_count,

            "fillerWords": sorted(filler_words),

            "fillerPercentage": filler_percentage,

            "pauseCount": pause_count,

            "totalPauseDuration": (
                round(total_pause_duration, 2)
                if total_pause_duration is not None
                else None
            ),

            "averagePauseDuration": (
                round(average_pause_duration, 2)
                if average_pause_duration is not None
                else None
            ),

            "durationSeconds": round(
                duration_seconds, 2
            ),

            "speechDurationSeconds": (
                round(speech_duration, 2)
                if speech_duration is not None
                else None
            ),

            "leadingSilenceSeconds": (
                round(leading_silence, 2)
                if leading_silence is not None
                else None
            ),

            "trailingSilenceSeconds": (
                round(trailing_silence, 2)
                if trailing_silence is not None
                else None
            ),

            "pauses": pauses,

            "pauseThresholdSeconds": (
                self.PAUSE_THRESHOLD
            ),

            "timestampedWordCount": len(
                valid_words
            ),

            "timingAvailable": bool(
                valid_words
            ),

            "metricsSource": (
                "whisper_word_timestamps"
                if valid_words
                else "whisper_transcript_only"
            )

        }


    def transcribe(
        self,
        audio_bytes,
        language="en"
    ):

        start = time.perf_counter()

        if not audio_bytes:

            raise ValueError(
                "Audio recording is empty"
            )

        if len(audio_bytes) > self.MAX_AUDIO_BYTES:

            raise ValueError(
                "Audio recording exceeds 15 MB"
            )

        try:

            audio = decode_audio(
                io.BytesIO(audio_bytes),
                sampling_rate=16000
            )

        except Exception as error:

            raise ValueError(
                "Unable to decode audio recording"
            ) from error

        duration_seconds = len(audio) / 16000

        if duration_seconds <= 0:

            raise ValueError(
                "Audio recording contains no samples"
            )

        if duration_seconds > self.MAX_AUDIO_SECONDS:

            raise ValueError(
                "Individual answer exceeds five minutes"
            )

        model = self.load_model()

        transcript_parts = []

        words = []

        with self.inference_lock:

            segments, info = model.transcribe(

                audio,

                language=language,

                beam_size=3,

                word_timestamps=True,

                vad_filter=True,

                vad_parameters={
                    "min_silence_duration_ms": 500
                },

                condition_on_previous_text=False,

                temperature=0.0

            )

            for segment in segments:

                text = segment.text.strip()

                if text:

                    transcript_parts.append(text)

                for word in segment.words or []:

                    if (
                        word.start is None
                        or word.end is None
                    ):

                        continue

                    words.append({

                        "word": word.word.strip(),

                        "start": round(
                            float(word.start), 3
                        ),

                        "end": round(
                            float(word.end), 3
                        ),

                        "probability": round(
                            float(word.probability), 4
                        )

                    })

        transcript = " ".join(
            transcript_parts
        ).strip()

        metrics = self.calculate_metrics(

            transcript,

            words,

            duration_seconds

        )

        execution_time = round(
            time.perf_counter() - start,
            2
        )

        result = {

            "transcript": transcript,

            "speech_detected": bool(transcript),

            "language": info.language,

            "model": self.model_name,

            "device": self.device,

            "compute_type": self.compute_type,

            "words": words,

            "metrics": metrics,

            "execution_time": execution_time

        }

        logger.info(

            "Speech transcription completed | "
            "Audio: %.2fs | Processing: %.2fs | "
            "Words: %s",

            duration_seconds,

            execution_time,

            metrics["wordCount"]

        )

        return result


speech_service = SpeechService()

import numpy as np
from faster_whisper import WhisperModel

_model = None


def get_model():
    global _model
    if _model is None:
        _model = WhisperModel("small", device="cpu", compute_type="int8")
    return _model


def transcribe_audio(audio_int16_bytes):
    audio_np = np.frombuffer(audio_int16_bytes, dtype=np.int16).astype(np.float32) / 32768.0
    segments, _ = get_model().transcribe(audio_np)
    return " ".join(s.text for s in segments).strip()
import pyaudio
import numpy as np
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

from .wakeword_service import listen_for_wakeword
from .stt_service import transcribe_audio
from .llm_service import ask_llm
from .tts_service import synthesize_speech

GROUP = "assistant"
RECORD_SECONDS = 5
RATE = 16000
CHUNK = 1280


def broadcast(payload):
    channel_layer = get_channel_layer()
    async_to_sync(channel_layer.group_send)(GROUP, {"type": "assistant_event", "payload": payload})


def record_audio(seconds=RECORD_SECONDS):
    pa = pyaudio.PyAudio()
    stream = pa.open(rate=RATE, channels=1, format=pyaudio.paInt16,
                      input=True, frames_per_buffer=CHUNK)
    frames = [stream.read(CHUNK, exception_on_overflow=False)
              for _ in range(int(RATE / CHUNK * seconds))]
    stream.stop_stream()
    stream.close()
    pa.terminate()
    return b"".join(frames)


def handle_wake():
    broadcast({"kind": "state", "state": "listening"})
    audio = record_audio()

    broadcast({"kind": "state", "state": "thinking"})
    text = transcribe_audio(audio)
    if not text.strip():
        broadcast({"kind": "state", "state": "idle"})
        return

    broadcast({"kind": "message", "role": "user", "text": text, "spoken": True})
    reply = ask_llm(text)
    broadcast({"kind": "message", "role": "assistant", "text": reply, "spoken": True})

    broadcast({"kind": "state", "state": "speaking"})
    audio_url = synthesize_speech(reply)
    broadcast({"kind": "audio", "url": audio_url})
    broadcast({"kind": "state", "state": "idle"})


def start_background_listener():
    listen_for_wakeword(wakeword="hey_jarvis", on_detected=handle_wake)
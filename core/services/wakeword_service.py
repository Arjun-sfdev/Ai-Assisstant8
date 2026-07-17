import pyaudio
import numpy as np
from openwakeword.model import Model

CHUNK = 1280


def listen_for_wakeword(wakeword="hey_jarvis", on_detected=None):
    model = Model(wakeword_models=[wakeword], inference_framework="onnx")
    pa = pyaudio.PyAudio()
    stream = pa.open(rate=16000, channels=1, format=pyaudio.paInt16,
                      input=True, frames_per_buffer=CHUNK)
    try:
        while True:
            chunk = np.frombuffer(stream.read(CHUNK, exception_on_overflow=False), dtype=np.int16)
            prediction = model.predict(chunk)
            if prediction.get(wakeword, 0) > 0.5:
                if on_detected:
                    on_detected()
    finally:
        stream.stop_stream()
        stream.close()
        pa.terminate()
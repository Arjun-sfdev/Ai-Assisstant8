import subprocess
import uuid
import os
from django.conf import settings

PIPER_VOICE_MODEL = "en_US-lessac-medium.onnx"  # use the exact model path you already tested


def synthesize_speech(text):
    filename = f"{uuid.uuid4().hex}.wav"
    out_dir = os.path.join(settings.MEDIA_ROOT, "tts")
    os.makedirs(out_dir, exist_ok=True)
    output_path = os.path.join(out_dir, filename)

    subprocess.run(
        ["piper", "--model", PIPER_VOICE_MODEL, "--output_file", output_path],
        input=text.encode(),
        check=True,
    )
    return f"{settings.MEDIA_URL}tts/{filename}"
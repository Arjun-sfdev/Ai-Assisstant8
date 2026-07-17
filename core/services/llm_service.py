import json
import requests
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

OLLAMA_URL = "http://localhost:11434/api/generate"
OLLAMA_MODEL = "llama3.1:8b"
GROUP = "assistant"

conversation_history = []


def _broadcast(payload):
    channel_layer = get_channel_layer()
    async_to_sync(channel_layer.group_send)(GROUP, {"type": "assistant_event", "payload": payload})


def ask_llm(user_text, remember=True):
    """Blocking, full-reply version — used for voice (needs the complete sentence before TTS)."""
    context = "\n".join(conversation_history[-10:])
    prompt = f"{context}\nUser: {user_text}\nAssistant:" if context else user_text
    r = requests.post(OLLAMA_URL, json={
        "model": OLLAMA_MODEL, "prompt": prompt, "stream": False,
        "options": {"num_predict": 300}
    }, timeout=180)
    reply = r.json().get("response", "").strip()
    if remember:
        conversation_history.append(f"User: {user_text}")
        conversation_history.append(f"Assistant: {reply}")
    return reply


def ask_llm_streaming(user_text, remember=True):
    """Streams tokens live to the browser as they generate — used for text mode."""
    context = "\n".join(conversation_history[-10:])
    prompt = f"{context}\nUser: {user_text}\nAssistant:" if context else user_text

    full_reply = ""
    _broadcast({"kind": "stream_start"})
    with requests.post(OLLAMA_URL, json={
        "model": OLLAMA_MODEL, "prompt": prompt, "stream": True,
        "options": {"num_predict": 300}
    }, stream=True, timeout=180) as r:
        for line in r.iter_lines():
            if not line:
                continue
            chunk = json.loads(line)
            token = chunk.get("response", "")
            if token:
                full_reply += token
                _broadcast({"kind": "stream_chunk", "text": token})
            if chunk.get("done"):
                break
    _broadcast({"kind": "stream_end"})

    if remember:
        conversation_history.append(f"User: {user_text}")
        conversation_history.append(f"Assistant: {full_reply}")
    return full_reply
import requests

OLLAMA_URL = "http://localhost:11434/api/generate"
OLLAMA_MODEL = "llama3.1:8b"   # change if you're using qwen3:8b etc.

conversation_history = []


def ask_llm(user_text, remember=True):
    context = "\n".join(conversation_history[-10:])
    prompt = f"{context}\nUser: {user_text}\nAssistant:" if context else user_text

    r = requests.post(
        OLLAMA_URL,
        json={"model": OLLAMA_MODEL, "prompt": prompt, "stream": False},
        timeout=120,
    )
    reply = r.json().get("response", "").strip()

    if remember:
        conversation_history.append(f"User: {user_text}")
        conversation_history.append(f"Assistant: {reply}")

    return reply
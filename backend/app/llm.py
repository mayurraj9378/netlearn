"""Provider-agnostic LLM access via LiteLLM. Switch models by editing .env only."""
from .config import settings


class LLMUnavailable(Exception):
    pass


def chat(messages: list[dict], max_tokens: int = 2500, temperature: float = 0.2) -> tuple[str, str]:
    """Try each configured model in order. Returns (answer, model_used)."""
    import litellm  # lazy import: keeps startup and tests fast

    last_err: Exception | None = None
    for model in settings.llm_chain:
        try:
            kwargs = {}
            if model.startswith("ollama"):
                kwargs["api_base"] = settings.ollama_api_base
            resp = litellm.completion(
                model=model, messages=messages, temperature=temperature, max_tokens=max_tokens, timeout=90, **kwargs
            )
            return resp.choices[0].message.content, model
        except Exception as e:  # noqa: BLE001 - try next provider
            last_err = e
    raise LLMUnavailable(str(last_err))

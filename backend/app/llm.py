"""Provider-agnostic LLM access via LiteLLM. Switch models by editing .env only."""
from .config import settings


class LLMUnavailable(Exception):
    pass


def _short(e: Exception) -> str:
    msg = str(e).strip()
    return f"{type(e).__name__}: {msg[-200:]}" if msg else type(e).__name__


def chat(messages: list[dict], max_tokens: int = 2500, temperature: float = 0.2) -> tuple[str, str]:
    """Try each configured model in order. Returns (answer, model_used)."""
    import litellm  # lazy import: keeps startup and tests fast

    errors: list[str] = []
    for model in settings.llm_chain:
        try:
            kwargs = {}
            if model.startswith("ollama"):
                kwargs["api_base"] = settings.ollama_api_base
            resp = litellm.completion(
                model=model,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                timeout=90,
                num_retries=3,  # waits and retries on rate limits
                **kwargs,
            )
            content = resp.choices[0].message.content
            if not content:
                raise ValueError("empty response (token limit used up by reasoning?)")
            return content, model
        except Exception as e:  # noqa: BLE001 - try next provider
            errors.append(f"{model} -> {_short(e)}")
    raise LLMUnavailable(" | ".join(errors))


def chat_with_tools(
    messages: list[dict], tools: list[dict], tool_choice: str = "auto", max_tokens: int = 2500, temperature: float = 0.2
) -> tuple[dict, str]:
    """Like chat(), but the model may answer with tool calls. Returns (assistant_message_dict, model_used)."""
    import litellm

    errors: list[str] = []
    for model in settings.llm_chain:
        try:
            kwargs = {}
            if model.startswith("ollama"):
                kwargs["api_base"] = settings.ollama_api_base
            resp = litellm.completion(
                model=model, messages=messages, tools=tools, tool_choice=tool_choice,
                temperature=temperature, max_tokens=max_tokens, timeout=90, num_retries=2, **kwargs,
            )
            m = resp.choices[0].message
            calls = [
                {"id": tc.id, "type": "function",
                 "function": {"name": tc.function.name, "arguments": tc.function.arguments or "{}"}}
                for tc in (getattr(m, "tool_calls", None) or [])
            ]
            msg: dict = {"role": "assistant", "content": m.content or ""}
            if calls:
                msg["tool_calls"] = calls
            elif not msg["content"]:
                raise ValueError("empty response (token limit used up by reasoning?)")
            return msg, model
        except Exception as e:  # noqa: BLE001 - try the next provider
            errors.append(f"{model} -> {_short(e)}")
    raise LLMUnavailable(" | ".join(errors))

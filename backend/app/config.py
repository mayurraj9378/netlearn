from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./netlearn.db"
    cors_origins: str = "http://localhost:5173"
    llm_model: str = "groq/llama-3.3-70b-versatile"
    llm_fallbacks: str = ""
    ollama_api_base: str = "http://localhost:11434"
    agent_enabled: bool = True      # tutor may call tools (subnet calculator, quiz, lesson lookup)
    agent_max_steps: int = 4        # max tool-calling rounds per question
    secret_key: str = ""            # signs login tokens. Empty = a random key is created once in backend/.secret_key
    access_token_days: int = 7      # how long a login lasts

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def llm_chain(self) -> list[str]:
        extra = [m.strip() for m in self.llm_fallbacks.split(",") if m.strip()]
        return [self.llm_model, *extra]


settings = Settings()

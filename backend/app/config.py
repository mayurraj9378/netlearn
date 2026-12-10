from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./netlearn.db"
    cors_origins: str = "http://localhost:5173"
    llm_model: str = "groq/llama-3.3-70b-versatile"
    llm_fallbacks: str = ""
    ollama_api_base: str = "http://localhost:11434"

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def llm_chain(self) -> list[str]:
        extra = [m.strip() for m in self.llm_fallbacks.split(",") if m.strip()]
        return [self.llm_model, *extra]


settings = Settings()

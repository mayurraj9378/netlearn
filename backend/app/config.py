from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"   # set to "production" on the live server
    database_url: str = "sqlite:///./netlearn.db"
    cors_origins: str = "http://localhost:5173"
    llm_model: str = "groq/openai/gpt-oss-120b"
    llm_fallbacks: str = ""
    ollama_api_base: str = "http://localhost:11434"
    agent_enabled: bool = True      # tutor may call tools (subnet calculator, quiz, lesson lookup)
    agent_max_steps: int = 4        # max tool-calling rounds per question
    secret_key: str = ""            # signs login tokens. Required in production
    access_token_days: int = 7      # how long a login lasts
    admin_user_ids: str = ""        # comma-separated account IDs allowed to open the Admin page, e.g. "1"
    tutor_guest_per_hour: int = 30  # AI tutor questions per hour: visitors who are not logged in
    tutor_user_per_hour: int = 100  # AI tutor questions per hour: logged-in users
    smart_search_per_hour: int = 40  # AI-assisted searches per hour per visitor

    @property
    def is_production(self) -> bool:
        return self.environment.strip().lower() == "production"

    @property
    def sqlalchemy_url(self) -> str:
        """Hosting companies hand out postgres:// URLs. SQLAlchemy needs to be told to use the psycopg driver."""
        url = self.database_url.strip()
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url[len(prefix):]
        return url

    @property
    def cors_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]

    @property
    def llm_chain(self) -> list[str]:
        extra = [m.strip() for m in self.llm_fallbacks.split(",") if m.strip()]
        return [self.llm_model, *extra]

    @property
    def admin_ids(self) -> set[int]:
        return {int(x) for x in self.admin_user_ids.replace(" ", "").split(",") if x.isdigit()}


settings = Settings()

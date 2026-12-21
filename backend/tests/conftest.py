import os

os.environ.setdefault("DATABASE_URL", "sqlite:///./test.db")
os.environ.setdefault("AGENT_ENABLED", "false")  # agent tests switch it on explicitly

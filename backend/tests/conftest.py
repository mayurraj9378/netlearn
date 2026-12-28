import os

os.environ.setdefault("DATABASE_URL", "sqlite:///./test.db")
os.environ.setdefault("AGENT_ENABLED", "false")  # agent tests switch it on explicitly
os.environ.setdefault("SECRET_KEY", "test-secret-key-used-only-in-tests-0123456789")


import pytest  # noqa: E402


@pytest.fixture(autouse=True)
def cheap_password_hashing(monkeypatch):
    """The real scrypt settings are deliberately slow. Tests use a light setting so they finish quickly."""
    from app import security

    monkeypatch.setattr(security, "_N", 2**10)


@pytest.fixture(autouse=True)
def reset_rate_limits():
    """Rate limits are kept in memory for the whole test run, so every test starts with empty counters."""
    from app.routers import auth, concepts, tutor

    for limiter in (tutor.guest_limit, tutor.user_limit, concepts.smart_limit, auth.register_limit, auth.login_limit, auth.delete_limit):
        limiter.reset()

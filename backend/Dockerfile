FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# run as a normal user, not as root
RUN useradd --create-home appuser && chown -R appuser /app
USER appuser
EXPOSE 8000
# 1) load the reviewed lessons from content/approved into the database (safe to repeat on every deploy)
# 2) start the API on the port the host gives us. --proxy-headers makes rate limits see each visitor's real address.
CMD ["sh", "-c", "python manage.py publish && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]

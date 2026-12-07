# Build from repo root:  docker build -f backend/Dockerfile -t sentinel-api .
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app/backend
COPY backend/requirements.txt .
RUN pip install -r requirements.txt
COPY backend/ .
COPY data/final_student_dataset.csv /app/data/final_student_dataset.csv
# Bake an initial model so the container starts instantly
RUN python -m ml.train --data /app/data/final_student_dataset.csv --log /nonexistent.csv && rm -rf tests
ENV DATA_PATH=/app/data/final_student_dataset.csv AUTH_DB=/state/auth.db
RUN useradd -m app && mkdir -p /state && chown -R app /app /state
USER app
EXPOSE 8000
HEALTHCHECK CMD python -c "import urllib.request as u;u.urlopen('http://localhost:8000/health')" || exit 1
# /state is a volume: holds predictive_log.csv + the latest retrained model
CMD ["sh", "-c", "mkdir -p /state/artifacts && [ -f /state/artifacts/model.joblib ] || cp artifacts/* /state/artifacts/; ARTIFACT_DIR=/state/artifacts LOG_PATH=/state/predictive_log.csv exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]

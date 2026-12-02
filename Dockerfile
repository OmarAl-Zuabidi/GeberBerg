FROM python:3.12-slim
RUN useradd --create-home --uid 10001 gb
WORKDIR /app
COPY backend/ backend/
COPY frontend/ frontend/
COPY shared/ shared/
COPY README.md .
RUN pip install --no-cache-dir "./backend[advanced,deploy]"
ENV GEBERBERG_FRONTEND=/app/frontend GEBERBERG_TRUST_PROXY=0
USER gb
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/api/health')" || exit 1
CMD ["gunicorn", "-w", "2", "-b", "0.0.0.0:8000", "geberberg.api:create_app()"]

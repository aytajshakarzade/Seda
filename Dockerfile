FROM node:24-bookworm-slim AS web
WORKDIR /site
COPY package*.json ./
RUN npm ci
COPY src src
COPY public public
COPY index.html .
RUN npm run build

FROM python:3.12-slim-bookworm
WORKDIR /site
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 ca-certificates && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY setup_models.py .
RUN python setup_models.py
COPY . .
COPY --from=web /site/dist ./dist
RUN useradd -m seda
USER seda
EXPOSE 3000
CMD ["python","-m","uvicorn","server:app","--host","0.0.0.0","--port","3000","--no-access-log"]

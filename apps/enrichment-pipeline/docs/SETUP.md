# Setup Guide

Run every command in this guide from `apps/enrichment-pipeline` (the directory
that contains this section's `package.json`).

## Prerequisites

- Node.js 20+
- pnpm 8+
- Docker & Docker Compose
- PostgreSQL 16 (if running outside Docker)

None of these are installed on a fresh machine yet — install Node.js from
https://nodejs.org (LTS) first, then `npm install -g pnpm`.

## Local Development

### 1. Install dependencies

```bash
pnpm install
```

### 2. Environment setup

```bash
cp .env.example .env.local
# Edit .env.local with your real API keys
```

### 3. Start services

```bash
docker-compose up -d
```

### 4. Run development

```bash
pnpm dev
```

- Backend: http://localhost:3001
- Frontend: http://localhost:3000

### 5. Test

```bash
pnpm test
```

## Troubleshooting

**Docker won't start?**

```bash
docker-compose down -v
docker-compose up -d
```

**Dependencies not found?**

```bash
rm pnpm-lock.yaml
pnpm install
```

**Port conflicts?** Edit `docker-compose.yml` ports or stop other services on
3000, 3001, 5432, 6379.

# UNAH Anniversary 2026 Collage

A small full‑stack app to build a photo collage in the shape of an SVG figure.  
You take a picture on one machine and it’s sent and displayed on another, larger screen.

## Tech stack

- Frontend
  - React + Vite
  - Socket.IO client
  - Ant Design (used selectively for UI messages/buttons)
- Backend
  - Node.js + Express (no database)
  - Socket.IO server
  - TypeScript
  - ESLint configured for the server
- Tooling & infra
  - Dockerfile (multi‑stage build)
  - Docker Compose
  - Environment variables via `.env` / `.env.prod`

## Features

- Capture a photo on one computer and send it in real time to another.
- Display photos in a collage arranged to match a target SVG shape.
- Live updates via WebSockets (Socket.IO).
- No external database required; everything is ephemeral/in‑memory.

## Project structure

```bash
.
├── client/   # React + Vite frontend
└── server/   # Express backend (TypeScript)
```

## Getting started (local dev)

### 1. Prerequisites

- Node.js (recommended: 20+)
- npm

### 2. Install dependencies

```bash
# From repo root
cd client
npm install

cd ../server
npm install
```

### 3. Run the app

In one terminal:

```bash
cd server
npm run dev
```

In another terminal:

```bash
cd client
npm run dev
```

Then open the URL shown by Vite (typically `http://localhost:5173`).

## Environment configuration

The project can use `.env` / `.env.prod` files for configuration:

- Frontend: Vite env vars (e.g. `VITE_*`).
- Backend: Express server config (ports, URLs, etc.).

(Section will be filled with exact variables.)

## Docker & Docker Compose

To build and run via Docker:

```bash
# Build image
docker build -t unah-anniversary-2026 .

# Run with Docker
docker run -p 3000:3000 unah-anniversary-2026
```

Or using Docker Compose:

```bash
docker compose up --build
```

(Section will be updated with precise commands and env details.)

## Linting (server)

ESLint is configured for the server:

```bash
cd server
npm run lint
```

## Author

- **Fernando Rivera**
  - GitHub: [@asterki](https://github.com/asterki)
  - Website: [asterki.xyz](https://asterki.xyz)
  - Email: [asterki.dev@proton.me](mailto:asterki.dev@proton.me)

## Contributing

Not currently looking for external contributions.
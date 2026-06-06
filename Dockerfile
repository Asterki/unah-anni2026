# ==============================================================
#   1️⃣  Build stage
# ==============================================================

FROM node:22-alpine AS builder
WORKDIR /app

# --------------------------------------------------
# 1. Client: install dependencies and build
# --------------------------------------------------
COPY client/package*.json ./client/
RUN cd client && npm ci

COPY client ./client
RUN cd client && npm run build   # -> dist/client

# --------------------------------------------------
# 2. Server: install dependencies and build
# --------------------------------------------------
COPY server/package*.json ./server/
RUN cd server && npm ci

COPY server ./server
RUN cd server && npm run build   # -> dist/server


# ==============================================================
#   2️⃣  Runtime stage
# ==============================================================

FROM node:22-alpine AS runtime

WORKDIR /app

# Copy only what we need for runtime:
# - server package.json (for "type": "module")
# - server node_modules
# - built dist (both client and server)
COPY --from=builder /app/server/package.json ./package.json
COPY --from=builder /app/server/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

ENV NODE_ENV=production
EXPOSE 3000

# We now have this layout in the container:
# /app/package.json         (type: module)
# /app/node_modules         (contains express, etc.)
# /app/dist/server/index.js (compiled server entry)
#
# So Node resolves bare imports like "express" correctly.

CMD ["node", "dist/server/index.js"]
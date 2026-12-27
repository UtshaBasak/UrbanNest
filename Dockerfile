# UrbanNest as one image: the API, serving the built site from the same address.
#
#   docker run -p 5000:5000 -e MONGO_URI="mongodb+srv://..." -e JWT_SECRET="..." \
#     ghcr.io/utshabasak/urbannest
#
# It holds no settings of its own; backend/.env.example lists them.

FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS site
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --ignore-scripts
COPY frontend/ ./
RUN npm run build

FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS packages
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
LABEL org.opencontainers.image.title="UrbanNest" \
      org.opencontainers.image.description="Homes to rent across Bangladesh, straight from their owners" \
      org.opencontainers.image.licenses="MIT"
ENV NODE_ENV=production PORT=5000
WORKDIR /app/backend
COPY --from=packages /app/backend/node_modules ./node_modules
COPY backend/ ./
COPY --from=site /app/frontend/dist /app/frontend/dist
# The image's "node" user, by number so any host can tell that it is not root
USER 1000
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --start-interval=2s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server.js"]

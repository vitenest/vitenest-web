# The website and the admin panel in one container. Settings come from the host when it starts:
# none are declared here, so no password ends up inside the image.
FROM node:22-slim
WORKDIR /app

# Packages first, so that a change in the code does not download them again.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

COPY . .
RUN npm run build

ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
CMD ["node", "server.js"]

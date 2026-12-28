FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force && mkdir /data && chown node:node /data
COPY bin ./bin
COPY src ./src
COPY examples ./examples
COPY index.js ./
ENV BAIZE_HOME=/data/workspace BAIZE_PORT=4190
USER node
CMD ["node", "bin/baize.js", "web"]

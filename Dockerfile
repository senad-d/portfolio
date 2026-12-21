# Official node:22.23.4-bookworm multi-platform index.
FROM node@sha256:7702d8aa4d5910871692af4480eb3ba86f23047a6417a44d857d06c95d060d3f

ENV ASTRO_TELEMETRY_DISABLED=1 \
    PLAYWRIGHT_BROWSERS_PATH=/home/node/.cache/ms-playwright

# Bookworm tools and Chromium dependencies from Playwright 1.60.0.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        xvfb fonts-noto-color-emoji fonts-unifont libfontconfig1 libfreetype6 \
        xfonts-scalable fonts-liberation fonts-ipafont-gothic fonts-wqy-zenhei \
        fonts-tlwg-loma-otf fonts-freefont-ttf \
        libasound2 libatk-bridge2.0-0 libatk1.0-0 libatspi2.0-0 libcairo2 \
        libcups2 libdbus-1-3 libdrm2 libgbm1 libglib2.0-0 libnspr4 libnss3 \
        libpango-1.0-0 libx11-6 libxcb1 libxcomposite1 libxdamage1 libxext6 \
        libxfixes3 libxkbcommon0 libxrandr2 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
RUN chown node:node /app

COPY --chown=node:node package.json package-lock.json ./
USER node
RUN npm ci --no-audit --cache /tmp/portfolio-npm-cache \
    && rm -rf /tmp/portfolio-npm-cache \
    && ./node_modules/.bin/playwright install chromium

COPY --chown=node:node astro.config.mjs eslint.config.mjs playwright.config.ts postcss.config.cjs tsconfig.json ./
COPY --chown=node:node .prettierignore .prettierrc.mjs ./
COPY --chown=node:node _templates/ ./_templates/
COPY --chown=node:node public/ ./public/
COPY --chown=node:node scripts/ ./scripts/
COPY --chown=node:node src/ ./src/
COPY --chown=node:node tests/ ./tests/

# Dev uses a free port; this checks liveness without assuming a fixed URL.
HEALTHCHECK CMD ["pgrep", "-f", "[n]ode .*/node_modules/[.]bin/astro dev"]
CMD ["npm", "run", "dev", "--", "--port", "0"]

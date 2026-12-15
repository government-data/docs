# The docs module's image: the guide built with Astro, served by an
# unprivileged nginx under /docs/ on port 8080.
#
#   docker build -t government-data-docs .
#   docker run --rm -p 8080:8080 government-data-docs   # http://localhost:8080/docs/
#
# Both bases are pinned by digest; the tag beside each is for people.

FROM node:22-slim@sha256:e9f565d32859f0cbfb52125eafe8be39390f24dac302dc3cdf566e8ba3ab21ee AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /site
# Dependencies first, so a change to the pages reuses this layer.
COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
# module.yaml: the version the footer shows (src/version/).
COPY astro.config.mjs tsconfig.json module.yaml ./
COPY public ./public
COPY src ./src
# The build's check that every Markdown image reaches its page.
COPY scripts/check-images.mjs ./scripts/
RUN pnpm run build

FROM nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e AS runtime
# nginx's mainline line: the stable 1.28 and 1.30 images still carry an nginx
# with CRITICAL fixes only in later releases. Alpine's packages with fixes the
# base has not taken yet (brotli-libs, libssl3/libcrypto3 when found): the
# system upgraded from the base's Alpine release, as root, then back to the
# image's non-root user (nginx.org's nginx stays the base's).
USER root
RUN apk upgrade --no-cache
USER 101
# Owned by the image's non-root user (uid 101), which reads them.
COPY --chown=nginx:nginx infra/nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=nginx:nginx infra/headers.inc /etc/nginx/conf.d/headers.inc
COPY --chown=nginx:nginx --from=build /site/dist /usr/share/nginx/html/docs
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/docs/healthz"]

FROM node:24.22.3-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS build
WORKDIR /app
ENV CYPRESS_INSTALL_BINARY=0
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG FEL_BUILD_REVISION
RUN FEL_BUILD_REVISION="$FEL_BUILD_REVISION" npm run build

FROM ghcr.io/nginx/nginx-unprivileged:1.30.8-alpine-slim@sha256:b0e2380aaf8e6e64528e8e3bd2ca580c358b510388395d65aead739a0eb56b7b
ARG FEL_BUILD_REVISION
LABEL org.opencontainers.image.revision="${FEL_BUILD_REVISION}"
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/index.html || exit 1

# The app as static files behind nginx, with a proxy to the API server on the
# same origin. The browser then needs no CORS rule and no build-time address.
#
#   docker build -t aplisay-frontend .
#   docker run -p 8080:8080 -e API_UPSTREAM=host.docker.internal:4000 aplisay-frontend
FROM node:22-slim AS build
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --network-timeout 600000
COPY vite.config.mjs index.html ./
COPY public ./public
COPY src ./src
# No REACT_APP_BACKEND_SERVER: the app then calls the origin that serves it.
RUN yarn build

FROM nginx:1.29-alpine
COPY --from=build /app/build /usr/share/nginx/html
COPY deploy/nginx/default.conf.template /etc/nginx/templates/default.conf.template
# host:port of the API server, as seen from this container.
ENV API_UPSTREAM=api:4000
EXPOSE 8080

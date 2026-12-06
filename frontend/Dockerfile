FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Static files + reverse proxy to the API, so the browser sees one origin and the auth cookie is first-party.
FROM nginx:1.27-alpine
# The nginx image fills ${API_UPSTREAM} into templates/*.template at startup.
ENV API_UPSTREAM=http://backend:9082
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

# Serves the game with nginx. Built from the repository root:
#   docker build -f deploy/Dockerfile --build-arg VERSION=$(git rev-parse --short HEAD) -t alkebu .
FROM nginx:1.27-alpine
# Changes with every deploy, so players never get files left over from an older version
ARG VERSION=dev
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html /usr/share/nginx/html/
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js
COPY assets /usr/share/nginx/html/assets
RUN sed -i "s|<head>|<head><base href=\"/v/${VERSION}/\">|" /usr/share/nginx/html/index.html \
	&& grep -q "/v/${VERSION}/" /usr/share/nginx/html/index.html
EXPOSE 80

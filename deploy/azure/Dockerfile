# syntax=docker/dockerfile:1.7
# Two targets. Deploy as two containers in ONE single-replica Azure Container App.
# Build context MUST be the repository root.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY server/MandarinTutor.csproj ./
RUN dotnet restore MandarinTutor.csproj
COPY server/*.cs ./
RUN dotnet publish MandarinTutor.csproj -c Release --no-restore -o /out /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS tutor
WORKDIR /app
COPY --from=build /out/ ./
# The API still binds only to 127.0.0.1:5088, inside the shared replica network.
ENV XDG_DATA_HOME=/state \
    MANDARIN_ANDROID_VOICE=1 \
    MANDARIN_REALTIME_DAILY_LIMIT=0 \
    MANDARIN_TUTOR_DAILY_LIMIT=0
COPY --chmod=755 <<'SH' /usr/local/bin/start-mandarin
#!/bin/sh
set -eu
# Marker must be provisioned on the dedicated persistent share, not the image.
if [ ! -f /state/.mandarin-tutor-volume ] || [ ! -w /state ]; then
  echo "Mandarin tutor persistent state unavailable; refusing startup." >&2
  exit 1
fi
exec dotnet /app/MandarinTutor.dll
SH
USER app
ENTRYPOINT ["/usr/local/bin/start-mandarin"]

FROM nginx:stable AS proxy
# Azure's HTTPS ingress terminates TLS. Only this container's port 8080 is exposed.
COPY <<'NGINX' /etc/nginx/conf.d/default.conf
limit_req_zone $binary_remote_addr zone=mandarin_voice:10m rate=15r/m;
server {
    listen 8080;
    server_name _;
    server_tokens off;
    client_max_body_size 16k;
    proxy_connect_timeout 3s;
    proxy_read_timeout 60s;
    proxy_send_timeout 60s;
    proxy_http_version 1.1;

    location = /health {
        proxy_pass http://127.0.0.1:5088;
        access_log off;
    }

    location ~ ^/api/voice/(check|session|end)$ {
        limit_except POST OPTIONS { deny all; }
        limit_req zone=mandarin_voice burst=10 nodelay;
        limit_req_status 429;
        proxy_pass http://127.0.0.1:5088;
        proxy_set_header Authorization $http_authorization;
        proxy_set_header Origin $http_origin;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        # Do not log request content or call IDs.
        access_log off;
    }

    # Never expose the local text tutor or any other backend endpoint.
    location / { return 404; }
}
NGINX
EXPOSE 8080

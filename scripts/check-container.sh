#!/bin/sh
# Start the container image and check that it serves the app's routes.
# No API server is needed: only paths the container answers itself are asked.
#
#   scripts/check-container.sh [image]
set -eu

IMAGE=${1:-aplisay-frontend}
PORT=${PORT:-18080}
NAME=aplisay-frontend-check-$$

fail() {
    echo "FAIL: $1" >&2
    docker logs "$NAME" 2>&1 | tail -n 20 >&2 || true
    exit 1
}

# API_UPSTREAM must resolve or nginx will not start. Nothing listens there.
docker run -d --rm --name "$NAME" -e API_UPSTREAM=127.0.0.1:9 -p "127.0.0.1:$PORT:8080" "$IMAGE" > /dev/null
trap 'docker rm -f "$NAME" > /dev/null 2>&1 || true' EXIT

base=http://127.0.0.1:$PORT
i=0
# Quiet: the first tries fail while nginx starts.
until curl -fs -o /dev/null "$base/"; do
    i=$((i + 1))
    [ "$i" -lt 20 ] || fail "the container did not answer on $base"
    sleep 1
done

# Each of these is a page of the app, so each must answer with index.html.
# /api is the one that is easy to break: /api/ belongs to the API server.
for path in / /login /signup /api; do
    out=$(curl -sS -o /dev/null -w '%{http_code} %{content_type}' "$base$path")
    case "$out" in
        "200 text/html"*) echo "ok   $path" ;;
        *) fail "$path answered '$out', expected 200 text/html" ;;
    esac
done

page=$(curl -fsS "$base/")
echo "$page" | grep -q '<div id="root">' || fail "index.html has no root element"

asset=$(echo "$page" | grep -o '/assets/[^"]*\.js' | head -n 1)
[ -n "$asset" ] || fail "index.html names no script under /assets/"
cache=$(curl -sS -o /dev/null -D - "$base$asset" | tr -d '\r' | grep -i '^cache-control:' || true)
case "$cache" in
    *immutable*) echo "ok   $asset is cached" ;;
    *) fail "$asset has cache header '$cache', expected immutable" ;;
esac

index_cache=$(curl -sS -o /dev/null -D - "$base/" | tr -d '\r' | grep -i '^cache-control:' || true)
case "$index_cache" in
    *no-cache*) echo "ok   index.html is not cached" ;;
    *) fail "index.html has cache header '$index_cache', expected no-cache" ;;
esac

# With no API server behind it, a proxied path must fail as a gateway error,
# not fall through to index.html.
code=$(curl -sS -o /dev/null -w '%{http_code}' "$base/api/health")
case "$code" in
    502|504) echo "ok   /api/health is passed to the API server" ;;
    *) fail "/api/health answered $code, expected 502 or 504 with no API server" ;;
esac

echo "The container serves the app."

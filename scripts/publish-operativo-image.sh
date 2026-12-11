#!/usr/bin/env bash
set -euo pipefail

API_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CONTEXT_ROOT="$(cd "$API_ROOT/.." && pwd)"
IMAGE="${VIGGO_OPERATIVO_IMAGE_NAME:-ghcr.io/alunzadev/viggo-operativo}"
PLATFORM="linux/amd64"
VERSION="$(cd "$API_ROOT" && node -p "require('./package.json').version")"

if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "La versión de package.json no es MAJOR.MINOR.PATCH: '$VERSION'" >&2
  exit 1
fi

if docker buildx imagetools inspect "$IMAGE:$VERSION" >/dev/null 2>&1; then
  echo "$IMAGE:$VERSION ya está publicada; sube la versión en package.json." >&2
  exit 1
fi

NPMRC_CONTENT=$'@alunzadev:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken='"$(gh auth token)"
export NPMRC_CONTENT
docker buildx build \
  --platform "$PLATFORM" \
  -f "$API_ROOT/docker/operativo.Dockerfile" \
  --secret id=npmrc,env=NPMRC_CONTENT \
  -t "$IMAGE:$VERSION" \
  --push "$CONTEXT_ROOT"

DIGEST="$(docker buildx imagetools inspect "$IMAGE:$VERSION" --format '{{json .Manifest.Digest}}' | tr -d '"')"
echo "Publicada: $IMAGE:$VERSION"
echo "Digest: $DIGEST"
echo "Paquete para ADMINISTRATIVO:"
printf '{"component":"operativo","version":"%s","platform":"%s","image":"%s","digest":"%s"}\n' \
  "$VERSION" "$PLATFORM" "$IMAGE" "$DIGEST"

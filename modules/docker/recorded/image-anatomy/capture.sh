#!/bin/sh
# Unit C2 (what an image is: config, layers, manifest, tag vs digest). Runs INSIDE the devcore-dind sandbox.
# Uses a throwaway local registry (devcore-registry) that is removed with its volume at the end.
set -u
out=/work/out-image-anatomy; rm -rf "$out"; mkdir -p "$out"
W=/work/anat; rm -rf $W; mkdir -p $W
REG=localhost:5099
clean() { docker rm -fv devcore-registry >/dev/null 2>&1; docker rmi -f $REG/tally:latest $REG/tally:v1 $REG/tally:v2 devcore-anat:v1 devcore-anat:v2 >/dev/null 2>&1; }
clean
docker pull -q alpine:3.21 >/dev/null; docker pull -q registry:2 >/dev/null
docker run -d --name devcore-registry -p 127.0.0.1:5099:5000 --memory 128m registry:2 >/dev/null; sleep 2
cat >$W/Dockerfile <<'EOF'
FROM alpine:3.21
ARG VERSION
RUN echo "$VERSION" > /version.txt
ENV APP_VERSION=$VERSION
USER 10001
CMD ["cat", "/version.txt"]
EOF
docker build -q --build-arg VERSION=v1 -t devcore-anat:v1 $W >/dev/null
docker build -q --build-arg VERSION=v2 -t devcore-anat:v2 $W >/dev/null
short() { sed -E 's/sha256:([0-9a-f]{12})[0-9a-f]{52}/sha256:\1…/g'; }

# 1. Config: what docker run will do by default
{ echo "\$ docker image inspect devcore-anat:v1   (selected fields: .Config.Cmd, .Config.Env, .Config.User, .Architecture, .Os)"
  docker image inspect -f 'Cmd={{json .Config.Cmd}}
Env={{json .Config.Env}}
User={{.Config.User}}
Architecture={{.Architecture}} Os={{.Os}}' devcore-anat:v1
} >"$out/01-config.txt" 2>&1

# 2. Layers: alpine's one layer plus one per file-changing step
{ echo "\$ docker history devcore-anat:v1"
  docker history --format 'table {{.CreatedBy}}\t{{.Size}}' devcore-anat:v1 | cut -c1-90
  echo "\$ docker image inspect -f '{{json .RootFS.Layers}}' devcore-anat:v1"
  docker image inspect -f '{{range .RootFS.Layers}}{{println .}}{{end}}' devcore-anat:v1 | short
  echo "\$ docker image inspect -f '{{json .RootFS.Layers}}' alpine:3.21"
  docker image inspect -f '{{range .RootFS.Layers}}{{println .}}{{end}}' alpine:3.21 | short
} >"$out/02-layers.txt" 2>&1

# 3. A tag is a movable name: push v1 as latest, then v2 as latest
{ docker tag devcore-anat:v1 $REG/tally:latest
  echo "\$ docker push $REG/tally:latest   # v1"
  docker push $REG/tally:latest 2>&1 | tail -n1 | short
  d1=$(docker image inspect -f '{{range .RepoDigests}}{{println .}}{{end}}' $REG/tally:latest | grep "^$REG/")
  docker tag devcore-anat:v2 $REG/tally:latest
  echo "\$ docker push $REG/tally:latest   # v2, same tag"
  docker push $REG/tally:latest 2>&1 | tail -n1 | short
  d2=$(docker image inspect -f '{{range .RepoDigests}}{{println .}}{{end}}' $REG/tally:latest | grep "^$REG/")
  docker rmi -f $REG/tally:latest devcore-anat:v1 devcore-anat:v2 >/dev/null
  echo "\$ docker run --rm $REG/tally:latest"
  docker run --rm $REG/tally:latest 2>/dev/null
  echo "\$ docker run --rm $d1   # pinned by digest" | short
  docker run --rm "$d1" 2>/dev/null
  echo "# digest of the first push:  $d1" | short
  echo "# digest of the second push: $d2" | short
} >"$out/03-tag-vs-digest.txt" 2>&1

# 4. The manifest and the saved image layout
{ echo "\$ docker buildx imagetools inspect --raw $REG/tally:latest   (selected fields: an index listing the image manifest and an attestation)"
  docker buildx imagetools inspect --raw $REG/tally:latest 2>/dev/null | tr ',' '\n' | grep -E 'mediaType|"size"|digest|architecture|reference.type' | head -n 14 | short || echo "(buildx not available)"
  echo "\$ docker save $REG/tally:latest | tar -t   # top level"
  docker save $REG/tally:latest | tar -t | grep -v '^blobs/sha256/.' | sort
  echo "# plus $(docker save $REG/tally:latest | tar -t | grep -c '^blobs/sha256/.') blobs (config, layers, manifests)"
} >"$out/04-manifest.txt" 2>&1

clean; rm -rf $W
{ docker version --format 'engine={{.Server.Version}}'; docker info -f 'storage-driver={{.Driver}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"

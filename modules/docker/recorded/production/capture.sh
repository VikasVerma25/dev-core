#!/bin/sh
# Unit J1 (production readiness review of the Tally image). Runs INSIDE the devcore-dind sandbox.
# Expects the Tally fixture at /work/tally. Creates devcore-prod:* images and a devcore-prod container, removed at the end.
set -u
out=/work/out-production; rm -rf "$out"; mkdir -p "$out"
W=/work/prod; rm -rf $W; cp -r /work/tally $W; cd $W
clean() { docker rm -f devcore-prod >/dev/null 2>&1; docker rmi -f devcore-prod:before devcore-prod:after >/dev/null 2>&1; }
clean
docker pull -q python:3.12-slim >/dev/null
BASE=$(docker image inspect -f '{{range .RepoDigests}}{{println .}}{{end}}' python:3.12-slim | grep '^python@' | head -n1 | sed 's/^python@/python:3.12-slim@/')
cat >Dockerfile.prod <<EOF
FROM $BASE
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py .
USER 10001
EXPOSE 8000
HEALTHCHECK --interval=5s --timeout=3s CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health')"]
CMD ["python", "app.py"]
EOF
docker build -q -f Dockerfile.ordered -t devcore-prod:before . >/dev/null
docker build -q -f Dockerfile.prod -t devcore-prod:after . >/dev/null
short() { sed -E 's/sha256:([0-9a-f]{12})[0-9a-f]{52}/sha256:\1…/g'; }

# 1. The review, as docker can answer it: base, user, health check, size
{ echo "\$ cat Dockerfile.ordered   # before"; cat Dockerfile.ordered
  echo "\$ cat Dockerfile.prod      # after"; cat Dockerfile.prod | short
  for t in before after; do
    echo "\$ docker image inspect devcore-prod:$t -f 'User={{.Config.User}} Healthcheck={{json .Config.Healthcheck}}'"
    docker image inspect devcore-prod:$t -f 'User={{.Config.User}} Healthcheck={{json .Config.Healthcheck}}'
    echo "\$ docker run --rm devcore-prod:$t id"; docker run --rm devcore-prod:$t id
  done
  echo "\$ docker image ls devcore-prod --format '{{.Tag}} {{.Size}}'"; docker image ls devcore-prod --format '{{.Tag}} {{.Size}}' | sort
} >"$out/01-review.txt" 2>&1

# 2. Run it with runtime limits; is it healthy, and are the limits applied?
{ echo "\$ docker run -d --name devcore-prod --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \\"
  echo "    --memory 256m --pids-limit 100 --restart on-failure:5 --log-opt max-size=10m --log-opt max-file=3 devcore-prod:after"
  docker run -d --name devcore-prod --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
    --memory 256m --pids-limit 100 --restart on-failure:5 --log-opt max-size=10m --log-opt max-file=3 devcore-prod:after >/dev/null
  i=0; while [ $i -lt 30 ]; do [ "$(docker inspect -f '{{.State.Health.Status}}' devcore-prod)" = healthy ] && break; sleep 1; i=$((i+1)); done
  echo "\$ docker inspect -f '{{.State.Health.Status}}' devcore-prod"; docker inspect -f '{{.State.Health.Status}}' devcore-prod
  echo "\$ docker inspect -f 'ReadonlyRootfs={{.HostConfig.ReadonlyRootfs}} CapDrop={{.HostConfig.CapDrop}} Memory={{.HostConfig.Memory}} PidsLimit={{.HostConfig.PidsLimit}} Restart={{.HostConfig.RestartPolicy.Name}}:{{.HostConfig.RestartPolicy.MaximumRetryCount}} Log={{.HostConfig.LogConfig.Config}}' devcore-prod"
  docker inspect -f 'ReadonlyRootfs={{.HostConfig.ReadonlyRootfs}} CapDrop={{.HostConfig.CapDrop}} Memory={{.HostConfig.Memory}} PidsLimit={{.HostConfig.PidsLimit}} Restart={{.HostConfig.RestartPolicy.Name}}:{{.HostConfig.RestartPolicy.MaximumRetryCount}} Log={{.HostConfig.LogConfig.Config}}' devcore-prod
  echo "\$ docker exec devcore-prod touch /app/x"; docker exec devcore-prod touch /app/x; echo "(exit $?)"
} >"$out/02-run-limits.txt" 2>&1
docker rm -f devcore-prod >/dev/null 2>&1

# 3. An SBOM: the list of what is inside, generated at build time
{ echo "\$ docker buildx build --sbom=true -f Dockerfile.prod --output type=local,dest=sbom-out ."
  docker buildx build --sbom=true -f Dockerfile.prod --output type=local,dest=$W/sbom-out . >/tmp/sbom.log 2>&1; rc=$?
  echo "(exit $rc)"; [ $rc -eq 0 ] || tail -n5 /tmp/sbom.log; rm -f /tmp/sbom.log
  echo "\$ ls sbom-out/*.json"; (cd $W/sbom-out && ls *.json 2>&1)
  f=$W/sbom-out/sbom.spdx.json
  if [ -f "$f" ]; then
    echo "\$ grep -o '\"SPDXID\": *\"SPDXRef-Package-[^\"]*\"' sbom.spdx.json | wc -l   # packages listed"
    grep -o '"SPDXID": *"SPDXRef-Package-[^"]*"' "$f" | wc -l
    echo "\$ grep -o '\"name\": *\"\\(flask\\|requests\\|openssl\\|libc6\\)\"' sbom.spdx.json | sort -u"
    grep -o '"name": *"\(flask\|requests\|openssl\|libc6\)"' "$f" | sort -u
  fi
} >"$out/03-sbom.txt" 2>&1

clean; docker image ls --format '{{.Repository}}' | grep -q '^docker/buildkit-syft-scanner$' && docker rmi -f $(docker image ls -q docker/buildkit-syft-scanner) >/dev/null 2>&1
cd /; rm -rf $W
{ docker version --format 'engine={{.Server.Version}}'; docker buildx version; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"

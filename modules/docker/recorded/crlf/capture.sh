#!/bin/sh
# Unit F3 (entrypoint "no such file or directory"). Runs INSIDE the devcore-dind sandbox.
# This script itself must stay LF; the test files are written with printf so their line endings are explicit.
set -u
out=/work/out-crlf; rm -rf "$out"; mkdir -p "$out"
W=/work/crlf-img; rm -rf $W; mkdir -p $W
docker pull -q alpine:3.21 >/dev/null
clean() { docker rmi -f devcore-crlf devcore-lf devcore-bash devcore-shform >/dev/null 2>&1; }
clean
img() { # tag, entrypoint file contents (printf format)
  printf "$2" >$W/entrypoint.sh; chmod +x $W/entrypoint.sh
  printf 'FROM alpine:3.21\nCOPY entrypoint.sh /entrypoint.sh\nENTRYPOINT ["/entrypoint.sh"]\n' >$W/Dockerfile
  docker build -q -t "$1" $W >/dev/null
}
run() { echo "\$ docker run --rm $1"; docker run --rm $1 2>&1; echo "(exit $?)"; }

# 1. The file exists, the error says it doesn't
img devcore-crlf '#!/bin/sh\r\necho "starting tally"\r\n'
{ echo "# entrypoint.sh was saved with Windows line endings (CRLF)"
  run devcore-crlf
  echo "\$ docker run --rm --entrypoint ls devcore-crlf -l /entrypoint.sh"
  docker run --rm --entrypoint ls devcore-crlf -l /entrypoint.sh 2>&1 | awk '{print $1, $NF}'
} >"$out/01-symptom.txt" 2>&1

# 2. What is really in the first line
{ echo "\$ head -n1 entrypoint.sh | od -c"
  head -n1 $W/entrypoint.sh | od -c | head -n2
  echo "# the kernel looks for an interpreter named \"/bin/sh\\r\", which does not exist"
} >"$out/02-bytes.txt" 2>&1

# 3. Same message, different cause: the interpreter is not in the image
img devcore-bash '#!/bin/bash\necho "starting tally"\n'
{ echo "# LF line endings, but #!/bin/bash on alpine (which has no bash)"
  run devcore-bash
} >"$out/03-missing-interpreter.txt" 2>&1

# 4. Run through sh instead of exec: the \r shows up differently
{ echo "\$ docker run --rm --entrypoint sh devcore-crlf /entrypoint.sh"
  docker run --rm --entrypoint sh devcore-crlf /entrypoint.sh 2>&1 | od -c | head -n3
  echo "(the echoed text ends in \\r: invisible in a terminal, but breaks paths, ports and comparisons)"
} >"$out/04-via-sh.txt" 2>&1

# 5. Fixed: convert to LF (sed here; dos2unix or an editor setting do the same)
img devcore-lf '#!/bin/sh\r\necho "starting tally"\r\n'
sed -i 's/\r$//' $W/entrypoint.sh; docker build -q -t devcore-lf $W >/dev/null
{ echo "\$ sed -i 's/\\r\$//' entrypoint.sh && docker build -t devcore-lf ."
  run devcore-lf
} >"$out/05-fixed.txt" 2>&1

clean; rm -rf $W
{ docker version --format 'engine={{.Server.Version}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"

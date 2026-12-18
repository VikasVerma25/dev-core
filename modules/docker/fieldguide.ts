// Field guide: the exact error text Docker and apps printed in recordings, what it means, the first check, the unit.
// fieldguide.test.ts asserts every `says` string appears in its recording.
export type Area = 'Starting' | 'Networking' | 'Files & permissions' | 'Exits & resources' | 'Images & builds'

export interface Entry { area: Area; says: string; file: string; exit?: number; means: string; check: string; unit: string }

export const AREAS: Area[] = ['Starting', 'Networking', 'Files & permissions', 'Exits & resources', 'Images & builds']

export const GUIDE: Entry[] = [
  // Starting
  { area: 'Starting', says: 'failed to connect to the docker API', file: 'orientation/12-no-daemon', means: 'The CLI cannot reach the daemon: it is not running, or DOCKER_HOST / the context points somewhere wrong.', check: 'docker context ls; systemctl status docker', unit: 'orientation' },
  { area: 'Starting', says: 'pull access denied for devcore-does-not-exist, repository does not exist', file: 'run-trace/06-err-image', exit: 125, means: 'The image name is wrong, or it is private and you are not logged in.', check: 'Spell-check the name and tag; docker login', unit: 'docker-run-trace' },
  { area: 'Starting', says: 'Minimum memory limit allowed is 6MB', file: 'run-trace/07-err-daemon', exit: 125, means: 'The daemon rejected the request before any container ran (exit 125 = Docker itself failed).', check: 'Read the flags you passed', unit: 'docker-run-trace' },
  { area: 'Starting', says: 'executable file not found in $PATH', file: 'run-trace/08-err-notfound', exit: 127, means: 'The command does not exist in the image (wrong name, not installed, or not on PATH).', check: 'docker image inspect -f "{{.Config.Cmd}} {{.Config.Entrypoint}}"', unit: 'docker-run-trace' },
  { area: 'Starting', says: 'exec: "/etc/hostname": permission denied', file: 'run-trace/09-err-notexec', exit: 126, means: 'The file exists but cannot be executed (no execute bit, or not a program).', check: 'ls -l on the file in the image; chmod +x in the Dockerfile', unit: 'docker-run-trace' },
  { area: 'Starting', says: 'exec /entrypoint.sh: no such file or directory', file: 'crlf/01-symptom', means: 'The script is there, but its interpreter is not: a CRLF shebang (#!/bin/sh\\r) or e.g. #!/bin/bash on alpine.', check: 'head -1 entrypoint.sh | od -c (look for \\r)', unit: 'crlf-entrypoint' },
  { area: 'Starting', says: 'port is already allocated', file: 'orientation/11-port-conflict', exit: 125, means: 'Another container or process already publishes that host port.', check: 'docker ps --filter publish=8000; ss -ltnp', unit: 'orientation' },

  // Networking
  { area: 'Networking', says: "can't connect to remote host (127.0.0.1): Connection refused", file: 'ports/01-not-published', means: 'Nothing listens on that host port: the container port is not published (or is published on another address).', check: 'docker port <container>', unit: 'networking-basics' },
  { area: 'Networking', says: 'Connection reset by peer', file: 'ports/03-listens-on-loopback', means: 'The port is published, but the app inside listens on 127.0.0.1 only.', check: 'docker logs (the "Running on" line); bind to 0.0.0.0', unit: 'networking-basics' },
  { area: 'Networking', says: 'urlopen error [Errno 111] Connection refused', file: 'ports/06-localhost-inside', means: 'Inside a container, localhost is the container itself, not the host.', check: 'Use host.docker.internal with --add-host …:host-gateway, or a container on the same network', unit: 'networking-basics' },
  { area: 'Networking', says: "bad address 'db:8000'", file: 'dns/01-default-bridge', means: 'The name does not resolve: the containers are on the default bridge (no DNS) or on different networks.', check: 'docker inspect -f "{{json .NetworkSettings.Networks}}" for both', unit: 'service-discovery' },
  { area: 'Networking', says: 'Name or service not known', file: 'dns/05-name-missing', means: 'No container with that name or alias is on this network (not started yet, or misspelt).', check: 'docker network inspect <net>', unit: 'service-discovery' },
  { area: 'Networking', says: 'download timed out', file: 'dns/04-isolation', means: 'Packets are dropped, not refused: separate networks when using an IP, or a firewall rule.', check: 'Same network? docker network connect; iptables DOCKER-USER', unit: 'published-ports-firewall' },

  // Files & permissions
  { area: 'Files & permissions', says: 'touch: /data/report.csv: Permission denied', file: 'permissions/01-denied', means: 'The container user\'s numeric uid does not own (or may not write to) the mounted folder.', check: 'docker exec <c> id; ls -ln on the host folder', unit: 'permissions' },
  { area: 'Files & permissions', says: 'touch: /data/x: Read-only file system', file: 'permissions/06-read-only', means: 'The mount (or the whole root filesystem with --read-only) is read-only.', check: 'docker inspect -f "{{json .Mounts}} {{.HostConfig.ReadonlyRootfs}}"', unit: 'permissions' },
  { area: 'Files & permissions', says: 'mount: permission denied (are you root?)', file: 'security/03-root-limits', means: 'Root in a container lacks SYS_ADMIN by default. Usually correct; do not reach for --privileged.', check: 'grep CapEff /proc/self/status', unit: 'container-security' },
  { area: 'Files & permissions', says: 'RTNETLINK answers: Operation not permitted', file: 'security/03-root-limits', means: 'Changing network interfaces needs NET_ADMIN, which containers do not get by default.', check: 'Add only that capability if the tool truly needs it', unit: 'container-security' },

  // Exits & resources
  { area: 'Exits & resources', says: 'exit=137 OOMKilled=true', file: 'memory/01-pid1-oom', means: 'The kernel killed the main process at the memory limit.', check: 'docker inspect -f "{{.State.OOMKilled}}"; docker stats', unit: 'memory-limits' },
  { area: 'Exits & resources', says: 'Running=true exit=0 OOMKilled=true', file: 'memory/02-child-oom', means: 'A child process was OOM-killed; the container kept running, so only logs and OOMKilled show it.', check: 'Search logs for -9 / killed; docker inspect', unit: 'memory-limits' },
  { area: 'Exits & resources', says: 'Exited (137)', file: 'restarts/01-exit-codes', exit: 137, means: 'SIGKILL from any source: OOM, docker kill, or docker stop after its timeout. Check OOMKilled to tell.', check: 'docker inspect -f "{{.State.ExitCode}} {{.State.OOMKilled}}"', unit: 'exit-codes-restarts' },
  { area: 'Exits & resources', says: 'exit code: 143', file: 'pid1/02-exec-nohandler-init', exit: 143, means: 'Ended by SIGTERM without handling it (128 + 15).', check: 'Does the app handle SIGTERM? Is it PID 1?', unit: 'pid1-and-signals' },
  { area: 'Exits & resources', says: 'exit code: 137', file: 'pid1/01-exec-nohandler', exit: 137, means: 'docker stop waited 10 s for PID 1 to exit, then killed it: PID 1 ignored SIGTERM.', check: 'Exec-form CMD, a SIGTERM handler, or --init', unit: 'pid1-and-signals' },

  // Images & builds
  { area: 'Images & builds', says: 'exec /bin/uname: exec format error', file: 'multi-arch/02-exec-format', means: 'The image\'s CPU architecture does not match the host (e.g. arm64 image on amd64).', check: 'docker image inspect -f "{{.Architecture}}"', unit: 'multi-arch' },
  { area: 'Images & builds', says: 'did not complete successfully: exit code: 255', file: 'multi-arch/03-cross-build', means: 'A RUN step failed during build; here because it ran a foreign-architecture binary without emulation.', check: 'Read the line above the ERROR; check --platform', unit: 'multi-arch' },
  { area: 'Images & builds', says: 'exec: "sh": executable file not found in $PATH', file: 'base-images/02-contents', exit: 127, means: 'The image has no shell (distroless, scratch).', check: 'Use a :debug variant or a debug container that joins its namespaces', unit: 'base-image-choice' },
]

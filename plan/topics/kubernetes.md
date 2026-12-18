# Kubernetes — Module Plan

Status: outline (not researched) · Track: Infrastructure · Depends on: Docker (B1, D1, D2, G1, E1)
Rules: [`../app-design.md`](../app-design.md)

## Goal
Reason about Kubernetes as a set of **controllers reconciling desired vs actual state**, debug
workloads that are Pending/crashing/unreachable, and make sound resource, rollout and networking decisions.

## Orientation unit (newcomer entry)
Job: run containers across many machines and keep them in the desired state (restart, reschedule, scale, roll out).
Vocabulary: cluster, node, control plane, pod, Deployment, ReplicaSet, Service, Ingress, namespace, ConfigMap/Secret, kubectl, manifest.
Landscape: Docker Compose (single host), Docker Swarm, Nomad, managed PaaS/serverless containers (e.g. Cloud Run, ECS ⚠) — and when a small team should *not* run Kubernetes.

## Candidate units
| Unit | Situation | Mechanism |
|---|---|---|
| `reconciliation` | You deleted a pod and it came back | Declarative API, controllers, watch loops, etcd as source of truth |
| `scheduling` | Pod stuck `Pending` | Scheduler filtering/scoring, requests, taints/tolerations, affinity |
| `pod-lifecycle` | `CrashLoopBackOff` | Restart policy, exponential backoff, exit codes, `kubectl describe/logs --previous` |
| `probes` | Healthy app keeps getting restarted under load | Liveness vs readiness vs startup probes, misconfigured thresholds |
| `services` | Pods have IPs — why a Service? / users can't reach the app | ClusterIP, EndpointSlices, kube-proxy (iptables/IPVS ⚠), selectors/labels mismatch |
| `ingress-dns` | Works by ClusterIP, fails by hostname | CoreDNS, Ingress/Gateway API, external traffic path |
| `resources-qos` | Pods OOMKilled / throttled; node pressure evictions | Requests vs limits, QoS classes, eviction → links `docker.memory-limits` |
| `rollouts` | Deploy caused 30 s of 502s | Deployment strategy, maxSurge/maxUnavailable, readiness gates, graceful termination (preStop, SIGTERM) |
| `config-secrets` | Changed ConfigMap, app didn't notice | Mount vs env, update propagation, Secret encoding ≠ encryption |
| `storage` | StatefulSet pod rescheduled, data missing | PV/PVC, StorageClass, access modes, StatefulSet identity |
| `autoscaling` | HPA doesn't scale | Metrics server, target utilization based on requests |
| `incident-lab` / `interview-drill` | Mixed | All |

## Sims
Control loop (desired vs actual, drift injection) · scheduler filter/score · Service routing packet path ·
rollout timeline (surge/unavailable sliders, readiness) · node pressure & eviction · CrashLoop backoff timer.

## Engine stress
Cluster-state visualization with many objects; Incident console with `kubectl` outputs (Recorded from a kind/k3d cluster).

## Sources
kubernetes.io docs & concepts, KEPs, kubernetes/kubernetes source, CNCF material, *Kubernetes Up & Running*, public postmortems.

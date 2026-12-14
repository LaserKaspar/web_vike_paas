# NERDS wildlife observation lab

The lab records wildlife observations (habitat, animal, time, and stream URL) in PostgreSQL. The same Vike/React application is deployed three ways: Docker for Task 1, daemonless Podman for Task 2, and Kubernetes for Task 3. Traefik is the public HTTPS entry point and exposes each task under a distinct path prefix.

The repository is public. It contains deployment instructions and private lab IP addresses, but **does not contain passwords, tokens, private keys, or database connection strings**. See [Credentials and private keys](#credentials-and-private-keys) for their host-local locations.

## Lab layout

```text
Browser
  | HTTPS :443 (HTTP :80 redirects to HTTPS)
  v
Proxmox host 192.168.68.153 (vmbr0)
  | DNAT + forwarding; vmbr1 is the isolated 10.10.10.0/24 lab network
  v
Traefik VM 10.10.10.104
  |-- /task-1/* --> Docker app workers 10.10.10.107-109
  |-- /task-2/* --> Podman land/sea services 10.10.10.110-112
  |-- /task-3/* --> MetalLB 10.10.10.120 --> ingress-nginx
  `-- /assets/* --> Docker worker 10.10.10.107 (shared Vike assets)

Docker, Podman, and Kubernetes app instances
  `-- PostgreSQL VM 10.10.10.103:5432 (shared observation database)
```

### Network addresses

| Address | Purpose |
|---|---|
| `192.168.68.153` | Proxmox management/LAN address; published HTTPS entry point |
| `10.10.10.1/24` | Proxmox gateway on isolated `vmbr1`; outbound NAT |
| `10.10.10.102` | Documentation VM, `nerds-docs` |
| `10.10.10.103` | PostgreSQL VM, `nerds-database`, TCP 5432 |
| `10.10.10.104` | Traefik HTTPS load balancer, TCP 80/443 |
| `10.10.10.105` | Docker-free Debian 12 clone template |
| `10.10.10.106` | Docker-enabled Debian 12 clone template |
| `10.10.10.107–109` | Task 1 Docker workers, TCP 8000 |
| `10.10.10.110–112` | Task 2 Podman workers, TCP 8001 land / 8002 sea |
| `10.10.10.113` | Kubernetes control plane 1 (CP1) |
| `10.10.10.114–116` | Kubernetes workers 1–3 |
| `10.10.10.117` | Kubernetes control plane 2 (CP2) |
| `10.10.10.120–129` | Reserved MetalLB address pool; ingress-nginx receives `.120` |
| `10.244.0.0/16` | Kubernetes Flannel pod network |
| `10.96.0.0/12` | Kubernetes service network |

VM IDs 102–117 match the last octet of their internal static IP. VM 101 is the original Debian/Docker source. Templates and task VMs use linked clones to conserve the LVM-thin pool.

## What each infrastructure component does

- **Proxmox VE** runs the VMs. `vmbr0` remains the management/LAN bridge. `vmbr1` is the isolated guest network. Host NAT provides guest outbound access, and DNAT sends LAN TCP ports 80/443 to Traefik.
- **Traefik** runs on VM 104. It terminates HTTPS using the lab certificate, redirects HTTP to HTTPS, selects a task by URL prefix, strips the task prefix where needed, and forwards requests to the correct backend. Its file-provider routes are in `deployment/traefik/dynamic.yml`.
- **Docker (Task 1)** uses a Docker daemon and Docker Compose on VMs 107–109. Each worker builds/runs `nerds-wildlife:task1` on port 8000. Traefik load-balances the Task 1 application across healthy workers.
- **Podman (Task 2)** runs rootful Podman containers without a shared Docker daemon. Each VM 110–112 runs two systemd-managed containers: `APP_KIND=land` on host port 8001 and `APP_KIND=sea` on port 8002.
- **Kubernetes (Task 3)** orchestrates the same image using containerd. CP1 and CP2 run control-plane components; three workers run the six app replicas (three land and three sea). The manifests and services are in `deployment/kubernetes/wildlife-app.yml`.
- **CP (control plane)** is the Kubernetes management tier: kube-apiserver accepts cluster operations, etcd stores cluster state, and scheduler/controller-manager place and reconcile workloads. Workers run the app pods.
- **Flannel** provides pod-to-pod networking using `10.244.0.0/16`.
- **MetalLB** implements a LoadBalancer service on this bare-metal VM network. Its L2 advertisement assigns `10.10.10.120` to ingress-nginx, making that service reachable from Traefik at `http://10.10.10.120:80`.
- **ingress-nginx** performs Kubernetes HTTP routing from the MetalLB address to the land/sea Kubernetes Services and rewrites their API paths.
- **PostgreSQL** on VM 103 is shared by all three task deployments. Observation records therefore remain visible across task environments.

## HTTPS routes and request flow

Use `https://192.168.68.153`. The certificate is self-signed, so browsers show a warning until it is trusted. HTTP on port 80 redirects to HTTPS. Paths are case-sensitive.

| Public path | Backend and behavior |
|---|---|
| `/task-1/` | Task 1 combined observation app on Docker (after stripping `/task-1`) |
| `/task-1/land`, `/task-1/sea` | Task 1 habitat-specific pages on Docker |
| `/task-1/api/observations` | Task 1 combined GET/POST observation API |
| `/task-1/land/api/observations`, `/task-1/sea/api/observations` | Task 1 habitat API paths; Traefik removes the task and habitat prefixes before forwarding to `/api/observations` |
| `/task-2/` | Redirects to `/task-2/land` |
| `/task-2/land` | Podman land service, port 8001 |
| `/task-2/sea` | Podman sea service, port 8002 |
| `/task-2/land/api/observations`, `/task-2/sea/api/observations` | Habitat API on the matching Podman service; Traefik removes both prefixes before forwarding to `/api/observations` |
| `/task-3/` | Redirects to `/task-3/land` |
| `/task-3/land`, `/task-3/sea` | Traefik strips `/task-3` and forwards to MetalLB/ingress-nginx, which selects the corresponding Kubernetes Service |
| `/task-3/land/api/observations`, `/task-3/sea/api/observations` | Traefik strips `/task-3`; ingress-nginx strips the habitat/API prefix and forwards `/api/observations` to the matching Service |
| `/assets/...` | Shared Vike CSS, JavaScript, and images served by Docker worker 107 |
| `/`, `/api/observations`, `/health` | Legacy Task 1 root paths retained for compatibility |

`GET /health` checks the database connection. Each habitat API accepts `GET` (optionally with `?kind=land` or `?kind=sea`) and `POST` JSON with `kind`, `animal`, `streamUrl`, and `observedAt`.

The `/assets/...` URLs emitted by Vike are root-relative, so Docker worker 107 must remain running while Task 2 or Task 3 is demonstrated. Traefik sends these shared static asset requests to worker 107 independently of the selected task. The task pages use normal page reloads when switching habitat so the browser URL remains under its task prefix.

### Request path examples

```text
GET /task-2/sea/api/observations?kind=sea
  Traefik: strip /task-2, then /sea
  Podman VM 110, 111, or 112: GET /api/observations?kind=sea on port 8002

POST /task-3/land/api/observations
  Traefik: strip /task-3
  MetalLB 10.10.10.120 -> ingress-nginx
  ingress-nginx: rewrite /land/api/observations to /api/observations
  Kubernetes nerds-land Service -> one land pod on port 8000
```

## Deployment and container locations

| Component | Source/configuration in this repository | Deployed location |
|---|---|---|
| Docker app | `Dockerfile`, `docker-compose.yml` | Each Docker VM: `/opt/nerds/wildlife`; Compose builds/runs `nerds-wildlife:task1` |
| Podman app and systemd units | `deployment/ansible/deploy-podman.yml`, `deployment/ansible/deploy-podman-service.yml`, `deployment/podman/nerds-app.service.j2` | Each Podman VM: `/opt/nerds/land.env`, `/opt/nerds/sea.env`, `/opt/nerds/nerds-wildlife.tar.gz`; units `/etc/systemd/system/nerds-land.service` and `nerds-sea.service`; rootful Podman image/container storage is managed under `/var/lib/containers` |
| Kubernetes app | `deployment/kubernetes/wildlife-app.yml` | `/root/nerds/kubernetes/wildlife-app.yml` on CP1; containers run under containerd image storage in `/var/lib/containerd` |
| Kubernetes add-ons | `deployment/ansible/deploy-kubernetes-addons.yml`, `deployment/kubernetes/metallb-pool.yml` | Manifests/downloads under `/root/nerds/kubernetes` on CP1; resources live in the cluster |
| Traefik | `deployment/traefik/traefik.yml`, `deployment/traefik/dynamic.yml`, `deployment/docker/traefik-compose.yml` | VM 104: `/opt/nerds/traefik`; config is bind-mounted read-only into the Traefik container |
| PostgreSQL | `deployment/docker/postgres-compose.yml` | VM 103: `/opt/nerds/postgres`; Docker named volume `postgres_data` persists database files |
| Documentation web server | `deployment/docs/index.html` | VM 102: `/var/www/html/index.html` served by nginx |
| Ansible and inventory | `deployment/ansible/*.yml`, `deployment/ansible/inventory.ini.example` | Proxmox host checkout: `/root/nerds/source` |
| Exported app image | Built by Docker worker 107 | Proxmox: `/root/nerds/artifacts/nerds-wildlife.tar.gz`; temporary copies on Podman/Kubernetes nodes under `/opt/nerds` |

When a bind-mounted Traefik route file changes, rerun `deploy-traefik.yml`; the playbook recreates the Traefik container so it reads the updated file.

## Credentials and private keys

Do not copy secret values into this public repository, the activity log, screenshots, shell history, or this README. The deployed lab credentials are kept on the Proxmox host:

| File/path | Contents and use |
|---|---|
| `/root/nerds/secrets/postgres.env` | PostgreSQL user/database/password for the database container; mode `0600` |
| `/root/nerds/secrets/database-url` | App PostgreSQL connection URL; mode `0600`; Ansible distributes it to protected app environment files/Kubernetes Secret |
| `/root/nerds/secrets/pve-lan-ip` | Proxmox LAN address used to add the address to the Traefik certificate; mode `0600` |
| `/root/.ssh/nerds-workers` | Ansible SSH **private key** used by the Proxmox host to administer the lab VMs; mode `0600` |
| `/root/.ssh/nerds-workers.pub` | Public half of that VM-management key; injected into provisioned guests |
| `/root/.ssh/known_hosts_nerds` | Dedicated SSH host-key database for the lab inventory |
| VM 104 `/opt/nerds/traefik/certs/tls.key` | Traefik HTTPS **private key**; mode `0600`; paired with `tls.crt` |
| VM 103 `/opt/nerds/postgres/.env` | Runtime copy of PostgreSQL credentials; mode `0600` |
| Docker workers `/opt/nerds/wildlife/.env` | Runtime `DATABASE_URL` and app configuration; mode `0600` |
| Podman workers `/opt/nerds/land.env`, `/opt/nerds/sea.env` | Runtime `DATABASE_URL` and habitat configuration; mode `0600` |
| Kubernetes namespace `nerds`, Secret `nerds-db` | Runtime database URL mounted as an environment variable by the app pods |
| Kubernetes CP VMs `/etc/kubernetes/pki`, `/etc/kubernetes/admin.conf`, `/root/.kube/config` | Kubernetes CA/control-plane material and administrator kubeconfigs; restrict access to root |

The Proxmox root login password is not stored in Git or generated by these playbooks. It was supplied for lab access; rotate it if it has not already been changed. The Traefik certificate key is for the self-signed lab HTTPS endpoint, not a production certificate.

## Selecting a task environment

The host has four CPU threads and about 15 GiB RAM. Keep the shared database, Traefik, and Docker worker 107 running. Run one task environment at a time; stop the other task VMs before starting the next. VM shutdown can take a minute.

Run commands as root on Proxmox from `/root/nerds/source`, using the example inventory. The current lab state is Task 3 (Kubernetes); Task 2 VMs and extra Docker workers are normally stopped to leave memory for the cluster.

```sh
cd /root/nerds/source
```

Task 1: start the Docker workers, then deploy the app. Task 2: keep worker 107 up for shared assets/image export, and start the Podman workers. Task 3: stop Podman and start all five Kubernetes nodes.

```sh
# Task 1
for id in 110 111 112 113 114 115 116 117; do
  if qm status "$id" | grep -q 'status: running'; then qm shutdown "$id" --timeout 90; fi
done
for id in 107 108 109; do qm start "$id"; done
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/deploy-docker-stack.yml --limit docker_workers

# Task 2 (after stopping Task 1's extra workers and Kubernetes VMs)
for id in 108 109 113 114 115 116 117; do
  if qm status "$id" | grep -q 'status: running'; then qm shutdown "$id" --timeout 90; fi
done
for id in 110 111 112; do qm start "$id"; done
ansible-playbook -i deployment/ansible/inventory.ini.example --limit "nerds-docker-107,podman_workers" deployment/ansible/deploy-podman.yml

# Task 3 (after stopping Podman workers)
for id in 110 111 112; do
  if qm status "$id" | grep -q 'status: running'; then qm shutdown "$id" --timeout 90; fi
done
if qm status 102 | grep -q 'status: running'; then qm shutdown 102 --timeout 90; fi
for id in 113 114 115 116 117; do qm start "$id"; done
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/provision-kubernetes.yml
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/deploy-kubernetes-addons.yml
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/deploy-kubernetes-app.yml
ansible-playbook -i localhost, deployment/ansible/install-k8s-monitoring.yml
```

The task selection commands manage VM power; they do not deploy updated code automatically. After changing application/configuration files, pull the public repository on Proxmox and rerun the matching deployment playbook. For an updated app image, deploy/build Docker worker 107 first, then run `deploy-podman.yml --limit nerds-docker-107` to export the image archive to Proxmox. The full Podman playbook also imports it on the Podman VMs; `deploy-kubernetes-app.yml` imports it on Kubernetes nodes.

## Monitoring and availability

The monitoring playbook records nodes, pods, `kubectl top nodes`, `kubectl top pods`, and recent events in `/var/log/nerds-k8s-health.log` on CP1. A Proxmox cron entry runs it every ten minutes and logs Ansible output to `/var/log/nerds-k8s-monitor-ansible.log`.

```sh
ansible -i deployment/ansible/inventory.ini.example nerds-k8s-cp1 -m shell -a 'kubectl get nodes -o wide; kubectl get pods -A -o wide'
ansible -i deployment/ansible/inventory.ini.example nerds-k8s-cp1 -m shell -a 'kubectl top nodes; kubectl top pods -n nerds'
ansible -i deployment/ansible/inventory.ini.example nerds-k8s-cp1 -m shell -a 'kubectl get ingress -n nerds; kubectl get events -A --sort-by=lastTimestamp | tail -n 20'
```

The Kubernetes API endpoint is the fixed CP1 address `10.10.10.113:6443`; it is not a separate API load balancer. The two control planes use stacked etcd, so either control-plane outage loses etcd quorum and prevents normal API operations. Existing application pods and ingress can continue serving during a CP1 outage, as tested, but this is not full API/control-plane HA.

## Repository map

```text
components/                  React UI and task-prefix-aware navigation
pages/                       Vike pages for the combined, land, and sea views
server/                      Express/Vike API handlers and PostgreSQL access
deployment/ansible/          Proxmox provisioning and service deployment playbooks
deployment/docker/           PostgreSQL and Traefik Compose files
deployment/traefik/          Static and dynamic Traefik configuration
deployment/podman/           Podman systemd unit template
deployment/kubernetes/       MetalLB and wildlife app manifests
deployment/proxmox/README.md Additional Proxmox setup and operations runbook
```

For local development, run `npm ci`, set `DATABASE_URL` to a PostgreSQL instance, and run `npm run dev`. The app creates its observation table/index on startup. Validate code with `npm run build` and `npx tsc --noEmit`.

# Proxmox lab deployment

See the repository [README](../../README.md) for the architecture diagram, component explanations, task URL map, container directories, and protected credential/key locations.

The lab uses the existing Debian 12 base VM and keeps the Proxmox management bridge (`vmbr0`) unchanged. `vmbr1` is the isolated guest network, with the Proxmox host at `10.10.10.1/24` providing outbound NAT and forwarding HTTPS to the Traefik VM.

| VM ID | Name | Address | Purpose |
|---:|---|---|---|
| 101 | `nerds-base-docker-source` | `10.10.10.101` | Existing Debian 12 base (Docker CE was already installed) |
| 102 | `nerds-docs` | `10.10.10.102` | Documentation web server |
| 103 | `nerds-database` | `10.10.10.103` | Shared PostgreSQL server |
| 104 | `nerds-traefik` | `10.10.10.104` | HTTPS load balancer |
| 105 | `nerds-base` | `10.10.10.105` | Docker-free Debian 12 clone template |
| 106 | `nerds-base-docker` | `10.10.10.106` | Docker clone template |
| 107–109 | `nerds-docker-*` | `10.10.10.107–109` | Task 1 Docker workers |
| 110–112 | `nerds-podman-*` | `10.10.10.110–112` | Task 2 Podman workers |
| 113 | `nerds-k8s-cp1` | `10.10.10.113` | Kubernetes control plane 1 |
| 114–116 | `nerds-k8s-w*` | `10.10.10.114–116` | Kubernetes workers |
| 117 | `nerds-k8s-cp2` | `10.10.10.117` | Kubernetes control plane 2 |

MetalLB's address pool is `10.10.10.120–10.10.10.129`. These addresses are not assigned to VMs.

## Initial host setup

Run the Ansible playbooks from the Proxmox host as root. The host needs `ansible-core` and `libguestfs-tools` (`virt-customize`); do not run a distribution upgrade as part of this setup. The project is public at `https://github.com/LaserKaspar/web_vike_paas`.

```sh
ansible-playbook -i localhost, deployment/ansible/configure-proxmox-apt.yml
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y ansible-core libguestfs-tools git
mkdir -p /root/nerds
git clone https://github.com/LaserKaspar/web_vike_paas.git /root/nerds/source
install -d -m 0700 /root/nerds/secrets
DB_PASSWORD="$(openssl rand -hex 32)"
printf 'POSTGRES_USER=nerds\nPOSTGRES_DB=nerds\nPOSTGRES_PASSWORD=%s\n' "$DB_PASSWORD" > /root/nerds/secrets/postgres.env
printf 'postgresql://nerds:%s@10.10.10.103:5432/nerds\n' "$DB_PASSWORD" > /root/nerds/secrets/database-url
chmod 0600 /root/nerds/secrets/*
cd /root/nerds/source
ansible-playbook -i localhost, deployment/ansible/configure-pve-network.yml
ansible-playbook -i localhost, deployment/ansible/prepare-base.yml
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/create-plain-base.yml
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/create-base-docker.yml
ansible-playbook -i localhost, deployment/ansible/create-vms.yml
```

`prepare-base.yml` uses VM 101, which must be stopped. It injects an SSH public key generated on the Proxmox host; the private key stays in `/root/.ssh/nerds-workers`. The existing VM 101 already contains Docker CE, so the automation preserves it as a source and creates VM 105 as the Docker-free base used by documentation, Podman, and Kubernetes guests. Review existing VM IDs before running the clone playbooks.

After creating the VMs, start the shared services and the relevant task VMs before each deployment playbook:

```sh
# Shared database, docs, and Task 1 Docker stack
for id in 102 103 104 107 108 109; do qm start "$id"; done
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/deploy-docker-stack.yml
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/deploy-traefik.yml

# Task 2: leave worker 107 up for shared static assets and image export
for id in 108 109; do qm shutdown "$id"; done
for id in 110 111 112; do qm start "$id"; done
ansible-playbook -i deployment/ansible/inventory.ini.example --limit "nerds-docker-107,podman_workers" deployment/ansible/deploy-podman.yml

# Task 3: stop Podman workers and docs, then start the Kubernetes nodes
for id in 110 111 112; do qm shutdown "$id"; done
qm shutdown 102
for id in 113 114 115 116 117; do qm start "$id"; done
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/provision-kubernetes.yml
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/deploy-kubernetes-addons.yml
ansible-playbook -i deployment/ansible/inventory.ini.example deployment/ansible/deploy-kubernetes-app.yml
ansible-playbook -i localhost, deployment/ansible/install-k8s-monitoring.yml
```

Export the Docker image to `/root/nerds/artifacts/nerds-wildlife.tar.gz` before stopping the Docker workers; the Podman and Kubernetes playbooks import that same build. The Podman and Kubernetes stacks use the shared database URL generated above.

## Resource policy

The host has four CPU threads and 15 GiB RAM. Docker, Podman, and Kubernetes are provisioned as separate environments, but only one application environment should be active at a time. The Kubernetes nodes use 2 GiB each to meet kubeadm's memory requirement; application VMs use 2 GiB or less. Stop the documentation VM while the Kubernetes cluster is active to leave sufficient memory for Proxmox.

The app and cluster VMs are linked clones of the two Debian templates. The host's LVM-thin pool cannot fit full copies of every 32 GiB template disk; keeping template VMs 105 and 106 intact is required for linked-clone operation.

The app is available at `https://192.168.68.153`; the certificate is self-signed. Traefik routes `/task-1/` to Docker, `/task-2/land` and `/task-2/sea` to the matching Podman service, and `/task-3/land` and `/task-3/sea` through MetalLB/ingress-nginx to Kubernetes. Habitat-specific API paths live below each habitat page path. `/assets/...` is served from Docker worker 107 because Vike emits root-relative static asset URLs. Keep worker 107 running during Task 2 or 3; Docker workers 108 and 109 may be stopped.

## Kubernetes monitoring and failover

The Ansible monitoring playbook records `kubectl get nodes`, `kubectl get pods`, `kubectl top nodes`, `kubectl top pods`, and recent events in `/var/log/nerds-k8s-health.log` on CP1. The playbook also checks kubelet on all workers; an Ansible cron entry runs it every ten minutes. Ansible output is appended on Proxmox to `/var/log/nerds-k8s-monitor-ansible.log`.

Daily checks from the Proxmox host:

```sh
ansible -i deployment/ansible/inventory.ini.example nerds-k8s-cp1 -m shell -a 'kubectl get nodes -o wide; kubectl get pods -A -o wide'
ansible -i deployment/ansible/inventory.ini.example nerds-k8s-cp1 -m shell -a 'kubectl top nodes; kubectl top pods -n nerds'
ansible -i deployment/ansible/inventory.ini.example nerds-k8s-cp1 -m shell -a 'kubectl get ingress -n nerds; kubectl get events -A --sort-by=lastTimestamp | tail -n 20'
ansible -i deployment/ansible/inventory.ini.example nerds-k8s-cp1 -m shell -a 'kubectl logs -n ingress-nginx deployment/ingress-nginx-controller --since=10m --tail=100'
ansible -i deployment/ansible/inventory.ini.example kubernetes_workers -m shell -a 'journalctl -u kubelet --since=-10m --no-pager'
```

To extend the cluster, create a Debian 12 VM from template 105 on `vmbr1`, assign a unique unused address, enable SSH with the Proxmox worker key, and add the host under `kubernetes_workers` in the Ansible inventory. Run `provision-kubernetes.yml` again; existing nodes skip their join tasks while the new worker receives prerequisites and joins CP1. Confirm it appears `Ready` with `kubectl get nodes -o wide` before deploying workloads.

The second control plane provides the requested failover exercise. The kubeadm endpoint is the fixed CP1 address `10.10.10.113:6443`, not a separate API load balancer; a CP1 outage therefore blocks API operations until it returns. The two-node stacked-etcd cluster also cannot retain etcd quorum with either control plane offline, so this is not full API/control-plane HA. During the test, verify that existing app pods and ingress continue serving, then restart CP1 and confirm the API becomes healthy again.

# NERDS Wildlife Observation Log

A small server-rendered app for recording which animal appeared, when it was seen, and the live stream where it appeared. PostgreSQL stores the shared log, so entries remain consistent across Docker workers, Podman workers, and Kubernetes replicas.

## Routes

- `/` records and lists observations from both habitats.
- `/land` records and lists land- and air-animal observations.
- `/sea` records and lists sea-animal observations.
- `GET /health` checks the database connection.
- `GET /api/observations[?kind=land|sea]` returns the observation log.
- `POST /api/observations` creates an observation with `kind`, `animal`, `streamUrl`, and `observedAt` fields.

Set `APP_KIND=land` or `APP_KIND=sea` to restrict an instance to one habitat; use `all` for the combined application. `DATABASE_URL` is required at runtime.

## Local development

```powershell
npm ci
$env:DATABASE_URL = "postgres://user:password@localhost:5432/nerds"
npm run dev
```

The server creates the `observations` table and its index on startup.

## Docker

Build and run the combined app:

```powershell
$env:DATABASE_URL = "postgres://user:password@db-host:5432/nerds"
$env:APP_KIND = "all"
docker compose up -d --build
```

The app listens on port `8000`. Deploy the same image on each worker and keep the PostgreSQL connection string identical across them.

## Podman and Kubernetes

Task 2 runs the same image as two services per Podman worker: `APP_KIND=land` on port `8001` and `APP_KIND=sea` on port `8002`. Task 3 uses the same image in Kubernetes Deployments with `imagePullPolicy: Never`, a `nerds-db` Secret for the database URL, and health probes against `/health`.

The lab topology, Ansible automation, Traefik routing, Kubernetes manifests, and cluster-monitoring routine are maintained under [`deployment/`](./deployment/).

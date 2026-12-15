# Public assets

- Treat existing public URLs as consumers when auditing assets. Check database-backed settings and stored vehicle image paths before removing a file.
- Keep the fleet image suggestions under `fleet/`. The `/api/fleet-images` endpoint discovers them by reading that directory.

# HTTP endpoints

- Keep route handlers thin and preserve response contracts used by booking clients and portals.
- Parse external input with the owning feature schema. Apply the existing role guard and check ownership before acting on records by ID.
- Verify provider payloads before invoking payment finalization. Preserve webhook and cron retry behavior.
- Require an admin session for `POST /api/admin/create`. First-admin setup runs through dashboard sign-in.

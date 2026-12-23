# Authentication

- Use the existing NextAuth v4 configuration and role guards for staff and portal sessions.
- Keep customer account access in `customers/`. Preserve the existing portal role, session, and ownership checks at each boundary.
- The first valid dashboard sign-in creates one admin when no admin or superadmin exists. Preserve the unique bootstrap ID and the dashboard-only setup request. Additional staff creation requires an admin session.

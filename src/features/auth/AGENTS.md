# Authentication

- Use the existing NextAuth v4 configuration and role guards for staff and portal sessions.
- Keep customer account access in `customers/`. Preserve the existing portal role, session, and ownership checks at each boundary.

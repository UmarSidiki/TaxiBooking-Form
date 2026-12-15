# Source boundaries

- Keep Next.js entry points under `app/` and locale negotiation in `middleware.ts`.
- Place business rules in their owning module under `features/`. Place reusable infrastructure under `shared/`.
- Use the existing `features/<domain>/ui/` folders for domain components and `shared/ui/` for reusable primitives.

# Notification delivery

- Use `notification-events.ts` for event definitions and `notify.ts` for dispatch. Preserve audience, locale, opt-in, quiet-hour, and channel rules.
- Keep shared email rendering in `emails/` and transport configuration in `settings/`. Verify a failure on either channel leaves the other eligible channel able to send.

# Operator settings

- Keep SMTP, WhatsApp linked-device state, and operator configuration here. Preserve stored configuration and protect credentials.
- Use the existing `lib/email.ts` transport, and keep WhatsApp auth changes serialized with the existing socket lock.
- Resolve the WhatsApp Web revision in the shared socket factory. Keep the lookup bounded and invalidate the cached revision when WhatsApp closes the handshake with code 405.

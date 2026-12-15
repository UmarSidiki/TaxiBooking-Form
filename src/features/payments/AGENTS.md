# Payments

- Keep server fare calculations in `lib/fare/`. Convert major currency units to integer minor units at the Stripe boundary.
- Finalize provider-verified payments through the existing paid booking services. Preserve retry safety across webhooks and payment-return endpoints.

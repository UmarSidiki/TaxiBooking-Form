# Shared infrastructure

- Keep this layer independent of features and routes. Pass domain inputs into shared helpers explicitly.
- Use `db/` for MongoDB connections, `http/` for API helpers, and `i18n/` for locale routing and message loading.

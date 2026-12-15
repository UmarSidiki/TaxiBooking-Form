# Maintenance commands

- Check package scripts and operator documentation before removing a standalone entry point. Migrations may be run manually.
- Preserve build-time settings sync. Keep data-changing migrations repeatable and respect each script’s database and dry-run options.

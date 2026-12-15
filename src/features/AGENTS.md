# Feature modules

Keep feature UI, hooks, services, models, and schemas with the domain that owns them. Follow the root layer rules for imports and keep HTTP adapters under `src/app/`.

| Module | Responsibility |
|---|---|
| `agent-api` | Operator API credentials and authorized agent requests |
| `auth` | Staff and portal authentication, sessions, and role guards |
| `booking` | Public and embeddable wizard, booking records, and appointment requests |
| `calendar` | Ride calendar, availability, time off, and private calendar feeds |
| `corporate` | Corporate accounts, recurring rides, and statements |
| `cron` | Scheduled job execution and run records |
| `customers` | Customer account access and self-service |
| `customers-admin` | Operator customer records and history |
| `dashboard` | Admin shell, navigation, and overview |
| `desk-booking` | Operator-entered bookings |
| `drivers` | Driver administration and portal |
| `emails` | Shared React Email templates, localization, and rendering |
| `fleet` | Vehicles, capacity, vehicle rate fields, and fleet administration |
| `form-builder` | Configurable booking form layouts and styling |
| `geo` | Geolocation and regional defaults |
| `invoices` | Invoice records and PDF generation |
| `marketing` | Campaigns, consent, audience management, and unsubscribe |
| `notifications` | Event definitions, channel planning, and delivery |
| `partners` | Affiliate access, overflow, and settlement |
| `payments` | Fare computation, checkout, verification, and paid finalization |
| `pricing` | Configurable pricing rules and operator price administration |
| `reports` | Revenue and document expiry reports |
| `reviews` | Customer reviews |
| `rides` | Dispatch, assignment, and ride activity |
| `settings` | Operator configuration, branding, and notification transports |

Update this map when a module is added, removed, renamed, or takes on a new responsibility.

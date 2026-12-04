import type { useTranslations } from "next-intl";

/** Short admin-facing label for an appointment request's payment preference. */
export function appointmentPaymentPreferenceLabel(
  preference: "cash" | "link",
  t: ReturnType<typeof useTranslations>
): string {
  return t(
    preference === "cash"
      ? "Dashboard.Rides.payment-preference-cash"
      : "Dashboard.Rides.payment-preference-link"
  );
}

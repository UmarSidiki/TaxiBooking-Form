"use client";

import { useEffect, useState } from "react";

export type ThankYouPaymentInfo = {
  tripId?: string | null;
  amount?: number | null;
  paymentMethod?: string | null;
  paymentPreference?: string | null;
  status?: string | null;
} | null;

/**
 * Resolves the booking shown on the thank-you page, by draft (live wizard) or
 * by trip id (provider redirects that only carry the trip).
 */
export function useThankYouPaymentInfo({
  draftId,
  tripId,
  method,
  pref,
}: {
  draftId: string | null;
  tripId: string | null;
  method: string | null;
  pref: string | null;
}) {
  const [paymentInfo, setPaymentInfo] = useState<ThankYouPaymentInfo>(null);

  useEffect(() => {
    const query = draftId
      ? `draftId=${encodeURIComponent(draftId)}`
      : tripId
        ? `tripId=${encodeURIComponent(tripId)}`
        : null;
    if (!query) return;
    let cancelled = false;
    fetch(`/api/payment-status?${query}`)
      .then((response) => response.json())
      .then((data) => {
        if (cancelled || !data?.success) return;
        setPaymentInfo(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [draftId, tripId]);

  const resolvedTripId = paymentInfo?.tripId ?? tripId;
  const paymentMethod = paymentInfo?.paymentMethod ?? method;
  const isRequest = paymentInfo
    ? paymentInfo.status === "requested"
    : method === "request";
  const preference = paymentInfo?.paymentPreference ?? pref;

  return { paymentInfo, tripId: resolvedTripId, paymentMethod, isRequest, preference };
}

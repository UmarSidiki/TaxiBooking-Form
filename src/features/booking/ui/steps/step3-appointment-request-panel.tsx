"use client";

import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { CalendarClock, Loader2 } from "lucide-react";
import { Step3DepositPanel } from "@/features/booking/ui/steps/step3-deposit-panel";
import type { Step3PaymentMethodsProps } from "@/features/booking/ui/steps/step3-payment-methods.types";

export function Step3AppointmentRequestPanel({
  onSubmit,
  ...props
}: Step3PaymentMethodsProps & { onSubmit: () => void }) {
  const {
    t,
    currencySymbol,
    totalPrice,
    isLoading,
    depositConfig,
    chargeAmount,
    balanceDue,
    quoteReady,
    multisafepayReady,
    handleAppointmentDepositMultisafepay,
    selectedPaymentMethod,
    setSelectedPaymentMethod,
    stripeConfig,
  } = props;

  const appointmentDepositRequired =
    depositConfig.appointment.enabled &&
    depositConfig.appointment.percent > 0 &&
    chargeAmount > 0;

  const linkAvailable = stripeConfig.enabled || multisafepayReady;
  const selectedPreference = linkAvailable
    ? selectedPaymentMethod === "cash"
      ? "cash"
      : "link"
    : "cash";

  if (appointmentDepositRequired) {
    return (
      <Step3DepositPanel
        {...props}
        mode="appointment"
        depositAmount={chargeAmount}
        balanceAmount={balanceDue}
        multisafepayReady={multisafepayReady}
        handleMultisafepay={handleAppointmentDepositMultisafepay}
      />
    );
  }

  return (
    <Card className="p-5 flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <CalendarClock className="size-5 text-primary mt-0.5" aria-hidden />
        <div className="flex flex-col gap-1 min-w-0">
          <h3 className="font-semibold text-lg">
            {t("Step3.appointment-request-title")}
          </h3>
          <p className="text-sm text-muted-foreground">
            {t("Step3.appointment-request-help")}
          </p>
        </div>
      </div>
      <p className="text-sm">
        {t("Step3.indicative-rate-label")}{" "}
        <span className="font-semibold tabular-nums">
          {currencySymbol}
          {totalPrice.toFixed(2)}
        </span>
      </p>
      <p className="text-sm font-medium">
        {t("Step3.appointment-payment-preference")}
      </p>
      <div
        className="pay-list"
        role="radiogroup"
        aria-label={t("Step3.appointment-payment-preference")}
      >
        {linkAvailable ? (
          <button
            type="button"
            role="radio"
            aria-checked={selectedPreference === "link"}
            onClick={() => setSelectedPaymentMethod("link")}
          >
            <span className="dot" aria-hidden="true" />
            <span className="t">
              <b>{t("Step3.appointment-pay-by-link")}</b>
              <small>{t("Step3.appointment-pay-by-link-hint")}</small>
            </span>
          </button>
        ) : null}
        <button
          type="button"
          role="radio"
          aria-checked={selectedPreference === "cash"}
          onClick={() => setSelectedPaymentMethod("cash")}
        >
          <span className="dot" aria-hidden="true" />
          <span className="t">
            <b>{t("Step3.appointment-pay-cash")}</b>
            <small>{t("Step3.appointment-pay-cash-hint")}</small>
          </span>
        </button>
      </div>
      <Button
        type="button"
        className="min-h-11 w-full"
        disabled={isLoading || totalPrice <= 0 || !quoteReady}
        onClick={onSubmit}
      >
        {isLoading ? (
          <>
            <Loader2 className="animate-spin" data-icon="inline-start" />
            {t("Step3.submitting-request")}
          </>
        ) : (
          t("Step3.request-this-appointment")
        )}
      </Button>
    </Card>
  );
}

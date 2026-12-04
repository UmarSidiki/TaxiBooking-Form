"use client";

import React, { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Card, CardContent } from '@/shared/ui/card';
import { CheckCircle, Clock, Loader2, Mail, Home } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTheme } from '@/features/settings/context/theme-context';
import { useTranslations } from 'next-intl';
import { useCurrency } from '@/shared/context/currency-context';
import { ThankYouSupport } from '@/features/booking/ui/thank-you-support';
import { useThankYouPaymentInfo } from '@/features/booking/hooks/useThankYouPaymentInfo';
export default function ThankYouPage() {
  const t = useTranslations();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [countdown, setCountdown] = useState(5);
  const [redirectUrl, setRedirectUrl] = useState<string>('/');
  const { settings } = useTheme();
  const { currencySymbol } = useCurrency();

  const draftId = searchParams.get('draftId');
  const tripIdParam = searchParams.get('tripId');
  const paymentMethodParam = searchParams.get('method');
  const prefParam = searchParams.get('pref');

  const { paymentInfo, tripId, paymentMethod, isRequest, preference } =
    useThankYouPaymentInfo({
      draftId,
      tripId: tripIdParam,
      method: paymentMethodParam,
      pref: prefParam,
    });

  const amount =
    typeof paymentInfo?.amount === "number" && Number.isFinite(paymentInfo.amount)
      ? paymentInfo.amount.toFixed(2)
      : searchParams.get("amount");
  const paymentMethodLabel = isRequest
    ? preference === "cash"
      ? t("ThankYou.pay-cash")
      : t("ThankYou.pay-by-link")
    : paymentMethod?.replaceAll("_", " ");

  useEffect(() => {
    if (settings?.redirectUrl) {
      setRedirectUrl(settings.redirectUrl);
    }

    const delay = settings?.thankYouStaySeconds ?? 5;
    setCountdown(delay);

    if (settings?.redirectUrl && settings?.redirectImmediatelyAfterBooking) {
      router.push(settings.redirectUrl);
    }
  }, [settings, router]);

  useEffect(() => {
    try {
      router.prefetch(redirectUrl);
    } catch (error) {
      // Prefetch is a best-effort hint; ignore failures
      console.debug('Prefetch failed', error);
    }
  }, [router, redirectUrl]);

  useEffect(() => {
    if (countdown <= 0) {
      // Immediate redirect
      router.push(redirectUrl);
      return;
    }

    const timer = setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [router, redirectUrl, countdown]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl border">
        <CardContent className="p-6 sm:p-8 lg:p-12">
          {/* Success Icon */}
          <div className="flex justify-center mb-6">
            <div className="relative">
                            <div className="relative bg-foreground text-background rounded-md p-4">
                {isRequest ? (
                  <Clock className="h-16 w-16 text-background" aria-hidden="true" />
                ) : (
                  <CheckCircle className="h-16 w-16 text-background" aria-hidden="true" />
                )}
              </div>
            </div>
          </div>

          {/* Success Message */}
          <div className="text-center space-y-4 mb-8">
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">
              {isRequest
                ? t("ThankYou.request-received-title")
                : t("ThankYou.thank-you-for-your-booking")}{" "}
            </h1>
            <p className="text-lg text-gray-600">
              {isRequest
                ? t("ThankYou.request-received-body")
                : t("ThankYou.your-trip-has-been-successfully-confirmed")}{" "}
            </p>
          </div>

          {/* Booking Details */}
          {tripId && (
            <div className="bg-muted rounded-lg p-4 sm:p-6 mb-6 sm:mb-8 border border-border">
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span className="text-sm font-medium text-gray-600">{t('ThankYou.trip-id')}</span>
                  <span className="text-sm sm:text-lg font-bold text-gray-900 font-mono break-all sm:break-normal">
                    {tripId}
                  </span>
                </div>
                {amount && (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="text-sm font-medium text-gray-600">{t('ThankYou.amount')}</span>
                    <span className="text-lg font-bold text-foreground">{currencySymbol}{amount}</span>
                  </div>
                )}
                {(paymentMethod || isRequest) && (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="text-sm font-medium text-gray-600">{t('ThankYou.payment-method')}</span>
                    <span className="text-sm font-semibold text-gray-900 capitalize">
                      {paymentMethodLabel}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Confirmation Email Info */}
          <div className="mb-6 rounded-lg border border-border bg-card p-4 sm:mb-8 sm:p-6">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <h3 className="mb-1 text-sm font-semibold text-foreground sm:text-base">
                  {isRequest
                    ? t('ThankYou.request-email-title')
                    : t('ThankYou.confirmation-email-sent')}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {isRequest
                    ? t('ThankYou.request-email-body')
                    : t('ThankYou.we-and-apos-ve-sent-a-confirmation-email-with-all-your-booking-details-please-check-your-inbox-and-spam-folder')}
                </p>
              </div>
            </div>
          </div>

          <ThankYouSupport t={t} />

          {/* Redirect Info */}
          <div className="text-center space-y-4">
            <div className="flex items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              <span className="text-sm">
                {t('ThankYou.redirecting-in')} <strong className="text-foreground">{countdown}</strong> {t('ThankYou.seconds')}...
              </span>
            </div>
            
            <Button
              onClick={() => router.push(redirectUrl)}
              className="w-full sm:w-auto"
              size="lg"
            >
              <Home className="mr-2 h-4 w-4" />
              {t('ThankYou.return-to-home')} </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

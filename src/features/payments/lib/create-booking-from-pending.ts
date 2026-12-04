import { Booking, PendingBooking } from '@/features/booking/model';
import { createBookingDocument } from '@/features/booking/lib/booking.repo';
import { Vehicle } from '@/features/fleet/model';
import { buildBookingEmailData } from '@/features/payments/lib/booking-email-data';
import { buildPaidBookingRecord } from '@/features/payments/lib/build-paid-booking-record';
import { isDuplicateKeyError } from '@/shared/lib/mongo-error';
import { resolvePublicUrl } from '@/features/settings/lib/public-url';
import type {
  FinalizePaidBookingInput,
  FinalizePaidBookingResult,
} from '@/features/payments/lib/finalize-paid-booking.types';
import { sendBookingEmails } from '@/features/payments/lib/send-booking-emails';
import { recordCheckoutMarketingConsent } from '@/features/marketing/lib/checkout/record-checkout-consent';
import { createCashBookingEmailData } from '@/features/booking/lib/create-cash-booking-email-data';
import { updateBookingFields } from '@/features/booking/lib/booking.repo';
import { sendRequestReceivedEmail } from '@/features/booking/email/request-received';
import { sendNewAppointmentRequestAdminEmail } from '@/features/booking/email/new-appointment-request-admin';
import type { CashBookingInput } from '@/features/booking/schema/cash-booking.schema';

const PAID_AMOUNT_TOLERANCE = 0.05;

export async function createBookingFromPending(
  input: FinalizePaidBookingInput,
  orderId: string,
  paidAmount: number,
  currency: string,
  paymentIds: {
    stripePaymentIntentId?: string;
    multisafepayOrderId?: string;
    multisafepayTransactionId?: string;
  },
  draftId?: string
): Promise<FinalizePaidBookingResult> {
  const pendingBooking = await PendingBooking.findOne({
    $or: [{ orderId }, ...(draftId ? [{ draftId }] : [])],
  });

  if (!pendingBooking) {
    return {
      success: false,
      retryable: true,
      message: 'Pending booking not found — payment may still be processing',
    };
  }

  const vehicle = await Vehicle.findById(pendingBooking.bookingData.selectedVehicle);

  if (!vehicle) {
    return { success: false, message: 'Vehicle not found for pending booking' };
  }

  const expectedAmount = Number(
    pendingBooking.expectedAmount ?? pendingBooking.bookingData.totalAmount,
  );
  if (Number.isFinite(expectedAmount) && paidAmount + PAID_AMOUNT_TOLERANCE < expectedAmount) {
    return {
      success: false,
      message: 'Paid amount does not match the booking total',
    };
  }

  const bookingPayload = buildPaidBookingRecord(orderId, pendingBooking, vehicle, {
    paymentMethod: input.provider,
    paidAmount,
    currency,
    draftId: draftId ?? pendingBooking.draftId,
    ...paymentIds,
  });

  try {
    const newBooking = await createBookingDocument(bookingPayload);
    const baseUrl = input.baseUrl || (await resolvePublicUrl()) || undefined;

    try {
      await recordCheckoutMarketingConsent({
        email: pendingBooking.bookingData.email,
        phone: pendingBooking.bookingData.phone,
      });
    } catch {
      // Consent capture must never fail a paid booking.
    }

    if (pendingBooking.purpose === 'appointment_deposit') {
      const emailData = await createCashBookingEmailData(
        pendingBooking.bookingData as unknown as CashBookingInput,
        vehicle,
        orderId,
        newBooking.totalAmount ?? paidAmount,
        baseUrl,
        newBooking._id.toString(),
        { paymentMethod: input.provider },
      );
      const customerSent = await sendRequestReceivedEmail(emailData);
      const adminSent = await sendNewAppointmentRequestAdminEmail(emailData);
      if (customerSent || adminSent) {
        await updateBookingFields(newBooking._id.toString(), {
          ...(customerSent ? { requestEmailSent: true } : {}),
          ...(adminSent ? { adminRequestEmailSent: true } : {}),
        });
      }
      await PendingBooking.deleteOne({ orderId });
      return {
        success: true,
        tripId: orderId,
        bookingId: newBooking._id.toString(),
        emails: { confirmationSent: customerSent, adminSent },
      };
    }

    const emailData = buildBookingEmailData(orderId, pendingBooking, vehicle, {
      bookingId: newBooking._id.toString(),
      paymentMethod: pendingBooking.paymentMethod || input.provider,
      currency,
      baseUrl,
    });

    const emails = await sendBookingEmails(emailData, newBooking._id.toString());

    await PendingBooking.deleteOne({ orderId });

    return {
      success: true,
      tripId: orderId,
      bookingId: newBooking._id.toString(),
      emails,
    };
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }

    const existing = await Booking.findOne({
      $or: [
        { tripId: orderId },
        ...(draftId ? [{ draftId }] : []),
        ...(paymentIds.stripePaymentIntentId
          ? [{ stripePaymentIntentId: paymentIds.stripePaymentIntentId }]
          : []),
        ...(paymentIds.multisafepayOrderId
          ? [{ multisafepayOrderId: paymentIds.multisafepayOrderId }]
          : []),
      ],
    });

    if (!existing) {
      throw error;
    }

    return {
      success: true,
      tripId: existing.tripId,
      bookingId: existing._id.toString(),
      alreadyExisted: true,
    };
  }
}

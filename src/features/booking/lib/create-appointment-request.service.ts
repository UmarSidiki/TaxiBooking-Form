import { sendRequestReceivedEmail } from "@/features/booking/email/request-received";
import { sendNewAppointmentRequestAdminEmail } from "@/features/booking/email/new-appointment-request-admin";
import { connectDB } from "@/shared/db";
import { generateTripId } from "@/shared/lib/generate-id";
import { getCurrencySymbol } from "@/shared/lib/utils";
import { sanitizeInput } from "@/shared/lib/validation";
import { isDuplicateKeyError } from "@/shared/lib/mongo-error";
import { Booking, PendingBooking } from "@/features/booking/model";
import {
  createBookingDocument,
  findRecentDuplicateBooking,
  updateBookingFields,
} from "@/features/booking/lib/booking.repo";
import { createCashBookingEmailData } from "@/features/booking/lib/create-cash-booking-email-data";
import { getSettingsCurrency } from "@/features/booking/lib/get-settings-currency";
import { isAppointmentRequestEnabled } from "@/features/booking/lib/is-appointment-request-enabled";
import { priceServerBooking } from "@/features/pricing/lib/price-server-booking";
import { fetchRouteDistanceKm } from "@/features/payments/lib/fare/route-distance";
import { loadPaymentSettings } from "@/features/payments/lib/load-payment-settings";
import type { CashBookingInput } from "@/features/booking/schema/cash-booking.schema";
import { Vehicle } from "@/features/fleet/model";
import { recordCheckoutMarketingConsent } from "@/features/marketing/lib/checkout/record-checkout-consent";

export type CreateAppointmentRequestResult =
  | { ok: true; tripId: string; totalAmount: number; message: string }
  | { ok: false; status: number; message: string };

export async function createAppointmentRequest(
  formData: CashBookingInput,
  baseUrl?: string,
  draftId?: string
): Promise<CreateAppointmentRequestResult> {
  if (!(await isAppointmentRequestEnabled())) {
    return { ok: false, status: 400, message: "Appointment request is disabled" };
  }

  await connectDB();

  if (draftId) {
    const existing = await Booking.findOne({ draftId });
    if (existing) {
      if (existing.status === "requested") {
        await updateBookingFields(existing._id.toString(), {
          paymentPreference: formData.paymentPreference ?? "link",
        });
      }
      return {
        ok: true,
        tripId: existing.tripId,
        totalAmount: existing.totalAmount ?? 0,
        message: "Request already received",
      };
    }
  }

  const vehicle = await Vehicle.findById(formData.selectedVehicle);
  if (!vehicle) {
    return { ok: false, status: 404, message: "Selected vehicle not found" };
  }
  if (!vehicle.isActive) {
    return { ok: false, status: 400, message: "Selected vehicle is not available" };
  }

  const existing = await findRecentDuplicateBooking({
    email: formData.email,
    phone: formData.phone,
    pickup: formData.pickup,
    date: formData.date,
    time: formData.time,
  });
  if (existing) {
    if (existing.status === "requested") {
      await updateBookingFields(existing._id.toString(), {
        paymentPreference: formData.paymentPreference ?? "link",
      });
    }
    return {
      ok: true,
      tripId: existing.tripId,
      totalAmount: existing.totalAmount ?? 0,
      message: "Request already received",
    };
  }

  const { settings } = await loadPaymentSettings();
  const distanceKm =
    formData.bookingType === "hourly"
      ? undefined
      : await fetchRouteDistanceKm({
          pickup: formData.pickup,
          dropoff: formData.dropoff || "",
          stops: formData.stops,
        });

  const serverPrice = await priceServerBooking({
    enforceServiceArea: true,
    vehicle,
    booking: formData,
    distanceKm,
    tax: settings ?? {},
    redeem: true,
    paymentMethod: "appointment",
  });
  if (!serverPrice.ok) {
    return { ok: false, status: 400, message: serverPrice.error };
  }
  const priced = serverPrice.quote;

  // A request with a required online deposit must be created by the payment
  // finalizer, never by this direct (unpaid) path.
  if (
    serverPrice.depositConfig.appointment.enabled &&
    serverPrice.depositConfig.appointment.percent > 0
  ) {
    return { ok: false, status: 400, message: "payment_required" };
  }

  // Never store a destination fare that silently ignored the route distance.
  if (
    formData.bookingType !== "hourly" &&
    formData.pickup &&
    formData.dropoff &&
    distanceKm == null
  ) {
    return { ok: false, status: 400, message: "Could not calculate the route distance" };
  }

  if (priced.total <= 0) {
    return { ok: false, status: 400, message: "Calculated fare is zero" };
  }
  const tripId = generateTripId();
  const currency = await getSettingsCurrency();
  const currencySymbol = getCurrencySymbol(currency);

  const bookingData = {
    tripId,
    draftId,
    pickup: formData.pickup,
    pickupLatLng: formData.pickupLatLng ?? undefined,
    dropoff: formData.dropoff || "",
    dropoffLatLng: formData.dropoffLatLng ?? undefined,
    stops: formData.stops || [],
    tripType: formData.tripType,
    bookingType: formData.bookingType,
    duration: formData.duration,
    date: formData.date,
    time: formData.time,
    returnDate: formData.returnDate,
    returnTime: formData.returnTime,
    passengers: formData.passengers,
    selectedVehicle: formData.selectedVehicle,
    vehicleDetails: {
      name: vehicle.name,
      price: `${currencySymbol}${vehicle.price}`,
      seats: `${vehicle.persons} persons`,
    },
    childSeats: formData.childSeats,
    babySeats: formData.babySeats,
    notes: sanitizeInput(formData.notes || ""),
    flightNumber: formData.flightNumber
      ? sanitizeInput(formData.flightNumber)
      : undefined,
    firstName: formData.firstName,
    lastName: formData.lastName,
    email: formData.email,
    phone: formData.phone,
    whatsappOptIn: formData.whatsappOptIn ?? false,
    locale: formData.locale,
    paymentMethod: "unpaid",
    paymentPreference: formData.paymentPreference ?? "link",
    paymentStatus: "pending" as const,
    status: "requested" as const,
    estimatedAmount: priced.total,
    totalAmount: priced.total,
    subtotalAmount: priced.subtotal,
    taxAmount: priced.taxAmount,
    taxPercentage: priced.taxPercentage,
    taxIncluded: priced.taxIncluded,
    depositDue: priced.depositDue,
    balanceDue: priced.balanceDue,
    fareLines: priced.lines,
    promoCode: priced.promoCode,
  };

  let saved: Awaited<ReturnType<typeof createBookingDocument>>;
  try {
    saved = await createBookingDocument(bookingData);
  } catch (error) {
    if (draftId && isDuplicateKeyError(error)) {
      const existing = await Booking.findOne({ draftId });
      if (existing) {
        return {
          ok: true,
          tripId: existing.tripId,
          totalAmount: existing.totalAmount ?? 0,
          message: "Request already received",
        };
      }
    }
    throw error;
  }

  if (draftId) {
    await PendingBooking.updateOne({ draftId }, { $set: { status: "abandoned" } });
  }

  try {
    await recordCheckoutMarketingConsent({
      email: formData.email,
      phone: formData.phone,
    });
  } catch {
    // Consent capture must never fail a received request.
  }

  const emailData = await createCashBookingEmailData(
    {
      ...formData,
      totalAmount: priced.total,
      subtotalAmount: priced.subtotal,
      taxAmount: priced.taxAmount,
      taxPercentage: priced.taxPercentage,
      taxIncluded: priced.taxIncluded,
    },
    vehicle,
    tripId,
    priced.total,
    baseUrl,
    saved._id.toString(),
    {
      paymentMethod:
        formData.paymentPreference === "cash" ? "cash" : "link",
    }
  );

  try {
    const customerSent = await sendRequestReceivedEmail(emailData);
    const adminSent = await sendNewAppointmentRequestAdminEmail(emailData);
    if (!adminSent) {
      console.error("Appointment-request admin notification failed:", tripId);
    }
    if (customerSent || adminSent) {
      await updateBookingFields(saved._id.toString(), {
        ...(customerSent ? { requestEmailSent: true } : {}),
        ...(adminSent ? { adminRequestEmailSent: true } : {}),
      });
    }
  } catch {
    // keep request create resilient
  }

  return {
    ok: true,
    tripId,
    totalAmount: priced.total,
    message: "Request received",
  };
}

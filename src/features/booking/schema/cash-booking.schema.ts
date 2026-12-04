import { z } from "zod";
import {
  isValidEmail,
  isValidName,
  isValidPhone,
} from "@/shared/lib/validation";

const MAX_SEATS = 10;

/** Coordinates of a picked address; required by the server when a service area is set. */
export const latLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const cashBookingStopSchema = z.object({
  location: z.string().trim().min(1),
  latLng: latLngSchema.nullish(),
  order: z.number().int().min(0),
  duration: z.number().nonnegative().optional(),
});

export const cashBookingBaseSchema = z.object({
  /** Client checkout draft, also sent as the Idempotency-Key header. */
  draftId: z.string().uuid().optional(),
  bookingType: z.enum(["destination", "hourly"]).optional(),
  pickup: z.string().trim().min(1),
  pickupLatLng: latLngSchema.nullish(),
  dropoff: z.string().optional(),
  dropoffLatLng: latLngSchema.nullish(),
  stops: z.array(cashBookingStopSchema).optional(),
  tripType: z.enum(["oneway", "roundtrip"]).default("oneway"),
  duration: z.number().positive().optional(),
  date: z.string().min(1),
  time: z.string().min(1),
  returnDate: z.string().optional(),
  returnTime: z.string().optional(),
  passengers: z.coerce.number().int().min(1).max(50).default(1),
  selectedVehicle: z.string().min(1),
  childSeats: z.coerce.number().int().min(0).max(MAX_SEATS).default(0),
  babySeats: z.coerce.number().int().min(0).max(MAX_SEATS).default(0),
  meetAndGreet: z.boolean().optional().default(false),
  promoCode: z.string().trim().max(40).optional(),
  companyWebsite: z.string().optional(),
  formStartedAt: z.number().optional(),
  turnstileToken: z.string().optional(),
  notes: z.string().optional().default(""),
  flightNumber: z.string().optional(),
  firstName: z.string().trim().min(1).refine(isValidName),
  lastName: z.string().trim().min(1).refine(isValidName),
  email: z.string().trim().refine(isValidEmail),
  phone: z.string().trim().refine(isValidPhone),
  whatsappOptIn: z.boolean().optional().default(false),
  locale: z.string().trim().max(8).optional(),
  /** Public cash/bank path only — provider fields are ignored by the service. */
  paymentMethod: z.enum(["cash", "bank_transfer"]).optional(),
  /** Appointment request: how the customer intends to pay once confirmed. */
  paymentPreference: z.enum(["cash", "link"]).optional(),
  totalAmount: z.number().optional(),
  subtotalAmount: z.number().optional(),
  taxAmount: z.number().optional(),
  taxPercentage: z.number().optional(),
  /** Echo of the server quote for emails; pricing never reads it from here. */
  taxIncluded: z.boolean().optional(),
});

/** A destination booking needs a dropoff or at least one stop. */
export function requireDropoffOrStop(
  data: {
    bookingType?: "destination" | "hourly";
    dropoff?: string;
    stops?: unknown[];
  },
  ctx: z.RefinementCtx
) {
  if (
    data.bookingType === "destination" &&
    !data.dropoff &&
    (!data.stops || data.stops.length === 0)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["dropoff"],
    });
  }
}

export const cashBookingInputSchema =
  cashBookingBaseSchema.superRefine(requireDropoffOrStop);

export type CashBookingInput = z.infer<typeof cashBookingInputSchema>;

type ParseOk = { success: true; data: CashBookingInput };
type ParseErr = { success: false; error: "invalid_body" };

export function parseCashBookingInput(body: unknown): ParseOk | ParseErr {
  const parsed = cashBookingInputSchema.safeParse(body);
  if (!parsed.success) {
    return { success: false, error: "invalid_body" };
  }
  return { success: true, data: parsed.data };
}

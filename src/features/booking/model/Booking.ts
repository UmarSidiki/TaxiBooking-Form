import mongoose, { Schema, Document } from "mongoose";
import { registerBookingIndexes } from "./booking-indexes";

export interface IBooking extends Document {
  tripId: string;
  /** Client checkout draft that produced this booking (idempotency key). */
  draftId?: string;
  pickup: string;
  /** Picked coordinates; absent on older bookings and typed addresses. */
  pickupLatLng?: { lat: number; lng: number };
  dropoff?: string;
  dropoffLatLng?: { lat: number; lng: number };
  stops?: Array<{
    location: string;
    latLng?: { lat: number; lng: number };
    order: number;
    duration?: number;
  }>;
  tripType: "oneway" | "roundtrip";
  bookingType?: "destination" | "hourly";
  duration?: number;
  date: string;
  time: string;
  returnDate?: string;
  returnTime?: string;
  passengers: number;
  selectedVehicle: string;
  vehicleDetails?: {
    name: string;
    price: string;
    seats: string;
  };
  childSeats: number;
  babySeats: number;
  meetAndGreet?: boolean;
  promoCode?: string;
  fareLines?: { code: string; amount: number }[];
  invoiceNumber?: string;
  notes: string;
  flightNumber?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  whatsappOptIn?: boolean;
  /** Unticked marketing opt-ins captured at checkout (opt-in only). */
  marketingEmailOptIn?: boolean;
  marketingWhatsappOptIn?: boolean;
  locale?: string;
  paymentMethod?: string;
  /** Appointment request: the method the customer chose when submitting. */
  paymentPreference?: "cash" | "link";
  paymentStatus: "pending" | "completed" | "failed" | "refunded";
  stripePaymentIntentId?: string;
  multisafepayOrderId?: string;
  multisafepayTransactionId?: string;
  status?: "requested" | "awaiting_payment" | "upcoming" | "completed" | "canceled";
  totalAmount?: number;
  estimatedAmount?: number;
  quotedAmount?: number;
  quotedAt?: Date;
  depositDue?: number;
  balanceDue?: number;
  declinedAt?: Date;
  declineReason?: string;
  paymentTokenHash?: string;
  requestEmailSent?: boolean;
  quoteEmailSent?: boolean;
  subtotalAmount?: number;
  taxAmount?: number;
  taxPercentage?: number;
  taxIncluded?: boolean;
  /** "manual" when an operator set a final price instead of the computed fare. */
  priceSource?: "computed" | "manual";
  /** Set when an operator created the booking from the desk. */
  createdBy?: {
    userId?: string;
    name?: string;
  };
  /** Whether the inbound appointment-request admin email was sent. */
  adminRequestEmailSent?: boolean;
  /** Shortfall in major units when a provider payment did not match the quote. */
  paymentMismatchAmount?: number;
  refundAmount?: number;
  refundPercentage?: number;
  /** Sum of captured payments in integer minor units (cents). */
  amountPaidCents?: number;
  /** Portion of amountPaidCents collected as an online deposit (cents). */
  depositPaidCents?: number;
  /** PaymentIntent that captured the online deposit (kept for refunds). */
  depositPaymentIntentId?: string;
  /** Sum of approved refunds in integer minor units (cents). */
  amountRefundedCents?: number;
  /** Pending change proposal awaiting payment. */
  pendingChange?: {
    newTotalCents: number;
    diffCents: number;
    payLinkId?: string;
    expiresAt?: Date;
    proposed?: Record<string, unknown>;
    createdAt?: Date;
  };
  canceledAt?: Date;
  thankYouEmailSent?: boolean;
  confirmationEmailSent?: boolean;
  adminNotificationSent?: boolean;
  reviewSubmitted?: boolean;
  assignedDriver?: {
    _id: string;
    name: string;
    email: string;
  };
  assignedPartner?: {
    _id: string;
    name: string;
    email: string;
  };
  assignmentEmailSent?: boolean;
  // Partner notification fields
  partnerNotificationSent?: boolean;
  eligiblePartnersCount?: number;
  availableForPartners?: boolean; // Track if ride is still available for partner acceptance
  partnerAcceptanceDeadline?: Date; // Optional deadline for partner acceptance
  partnerReviewStatus?: "pending" | "approved" | "rejected";
  partnerMarginPercentage?: number;
  partnerMarginAmount?: number;
  partnerPayoutAmount?: number;
  partnerApprovedAt?: Date;
  /** Who is paid when both a driver and a partner are on the ride. */
  responsibleAssignee?: "driver" | "partner";
  driverRideStatus?: "assigned" | "started" | "arrived" | "completed" | "no_show";
  cashCollected?: number;
  pickupReminderSent?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const LatLngSchema = new Schema(
  { lat: { type: Number, required: true }, lng: { type: Number, required: true } },
  { _id: false }
);

const BookingSchema: Schema = new Schema({
  tripId: { type: String, required: true, unique: true },
  draftId: { type: String, unique: true, sparse: true },
  pickup: { type: String, required: true },
  pickupLatLng: { type: LatLngSchema, default: undefined },
  dropoff: { type: String },
  dropoffLatLng: { type: LatLngSchema, default: undefined },
  stops: [{
    location: { type: String, required: true },
    latLng: { type: LatLngSchema, default: undefined },
    order: { type: Number, required: true },
    duration: { type: Number, default: 0 }
  }],
  tripType: { type: String, enum: ["oneway", "roundtrip"], required: true },
  bookingType: { type: String, enum: ["destination", "hourly"] },
  duration: { type: Number },
  date: { type: String, required: true },
  time: { type: String, required: true },
  returnDate: { type: String },
  returnTime: { type: String },
  passengers: { type: Number, required: true },
  selectedVehicle: { type: Schema.Types.ObjectId, ref: "Vehicle", required: true },
  vehicleDetails: {
    name: { type: String },
    price: { type: String },
    seats: { type: String },
  },
  childSeats: { type: Number, default: 0 },
  meetAndGreet: { type: Boolean, default: false },
  promoCode: { type: String },
  fareLines: { type: [{ code: String, amount: Number }], default: undefined },
  invoiceNumber: { type: String, unique: true, sparse: true },
  invoiceNotifiedAt: { type: Date },
  corporateAccountId: { type: Schema.Types.ObjectId, ref: "CorporateAccount" },
  recurringId: { type: Schema.Types.ObjectId },
  quoteFollowUpSent: { type: Boolean, default: false },
  depositDue: { type: Number },
  balanceDue: { type: Number },
  babySeats: { type: Number, default: 0 },
  notes: { type: String, default: "" },
  flightNumber: { type: String },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, required: true },
  whatsappOptIn: { type: Boolean, default: false },
  marketingEmailOptIn: { type: Boolean, default: false },
  marketingWhatsappOptIn: { type: Boolean, default: false },
  locale: { type: String },
  paymentMethod: { type: String, default: "stripe" },
  paymentPreference: { type: String, enum: ["cash", "link"] },
  paymentStatus: {
    type: String,
    enum: ["pending", "completed", "failed", "refunded"],
    default: "pending"
  },
  stripePaymentIntentId: { type: String, unique: true, sparse: true },
  depositPaymentIntentId: { type: String, index: true },
  multisafepayOrderId: { type: String, unique: true, sparse: true },
  multisafepayTransactionId: { type: String, unique: true, sparse: true },
  status: {
    type: String,
    enum: ["requested", "awaiting_payment", "upcoming", "completed", "canceled"],
    default: "upcoming"
  },
  totalAmount: { type: Number },
  estimatedAmount: { type: Number },
  quotedAmount: { type: Number },
  quotedAt: { type: Date },
  declinedAt: { type: Date },
  declineReason: { type: String },
  paymentTokenHash: { type: String, index: true, sparse: true },
  requestEmailSent: { type: Boolean, default: false },
  quoteEmailSent: { type: Boolean, default: false },
  subtotalAmount: { type: Number },
  taxAmount: { type: Number },
  taxPercentage: { type: Number },
  taxIncluded: { type: Boolean, default: false },
  priceSource: { type: String, enum: ["computed", "manual"] },
  createdBy: {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String },
  },
  adminRequestEmailSent: { type: Boolean, default: false },
  paymentMismatchAmount: { type: Number },
  refundAmount: { type: Number },
  refundPercentage: { type: Number },
  amountPaidCents: { type: Number },
  depositPaidCents: { type: Number },
  amountRefundedCents: { type: Number },
  pendingChange: { type: Schema.Types.Mixed },
  canceledAt: { type: Date },
  thankYouEmailSent: { type: Boolean, default: false },
  confirmationEmailSent: { type: Boolean, default: false },
  adminNotificationSent: { type: Boolean, default: false },
  reviewSubmitted: { type: Boolean, default: false },
  assignedDriver: {
    _id: { type: Schema.Types.ObjectId, ref: "Driver" },
    name: { type: String },
    email: { type: String },
  },
  assignedPartner: {
    _id: { type: Schema.Types.ObjectId, ref: "Partner" },
    name: { type: String },
    email: { type: String },
  },
  assignmentEmailSent: { type: Boolean, default: false },
  // Partner notification fields
  partnerNotificationSent: { type: Boolean, default: false },
  eligiblePartnersCount: { type: Number, default: 0 },
  availableForPartners: { type: Boolean, default: false },
  partnerAcceptanceDeadline: { type: Date },
  partnerReviewStatus: {
    type: String,
    enum: ["pending", "approved", "rejected"],
  },
  partnerMarginPercentage: { type: Number },
  partnerMarginAmount: { type: Number },
  partnerPayoutAmount: { type: Number },
  partnerApprovedAt: { type: Date },
  responsibleAssignee: { type: String, enum: ["driver", "partner"] },
  driverRideStatus: { type: String, enum: ["assigned", "started", "arrived", "completed", "no_show"] },
  cashCollected: { type: Number, min: 0 },
  pickupReminderSent: { type: Boolean, default: false },
}, {
  timestamps: true,
});

registerBookingIndexes(BookingSchema);

const Booking = mongoose.models.Booking || mongoose.model<IBooking>("Booking", BookingSchema);

export default Booking;

export interface BookingInput {
  bookingType?: "destination" | "hourly";
  draftId?: string;
  pickup: string;
  dropoff?: string;
  stops?: Array<{
    location: string;
    order: number;
    duration?: number;
  }>;
  tripType: "oneway" | "roundtrip";
  duration?: number;
  date: string;
  time: string;
  returnDate?: string;
  returnTime?: string;
  passengers: number;
  selectedVehicle: string;
  childSeats: number;
  babySeats: number;
  notes: string;
  flightNumber?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  cardNumber?: string;
  expiry?: string;
  cvv?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  stripePaymentIntentId?: string;
  multisafepayOrderId?: string;
  multisafepayTransactionId?: string;
  totalAmount?: number;
  subtotalAmount?: number;
  taxAmount?: number;
  taxPercentage?: number;
}


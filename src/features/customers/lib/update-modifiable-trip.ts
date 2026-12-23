import type { UpdateQuery } from "mongoose";
import { Booking, type IBooking } from "@/features/booking/model";

export const MODIFIABLE_STATUSES = ["requested", "awaiting_payment", "upcoming"];

export function updateModifiableTrip(
  id: IBooking["_id"],
  version: number | undefined,
  update: UpdateQuery<IBooking>,
) {
  return Booking.findOneAndUpdate(
    { _id: id, status: { $in: MODIFIABLE_STATUSES }, __v: version },
    update,
    { returnDocument: "after" },
  );
}

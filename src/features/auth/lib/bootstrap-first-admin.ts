import { hash, truncates } from "bcryptjs";
import { mongo, Types } from "mongoose";
import { User } from "@/features/auth/model";
import { createAdminSchema } from "@/features/auth/schema/password-reset.schema";

// The unique _id index lets only one request create the first admin.
const FIRST_ADMIN_ID = new Types.ObjectId("000000000000000000000001");

export async function bootstrapFirstAdmin(email: string, password: string) {
  const setup = createAdminSchema.safeParse({ email, password, name: "Administrator" });
  if (!setup.success || truncates(password)) return null;

  if (await User.exists({ role: { $in: ["admin", "superadmin"] } })) return null;

  const passwordHash = await hash(password, 10);
  await User.init();

  try {
    return await User.create({
      _id: FIRST_ADMIN_ID,
      email: setup.data.email,
      password: passwordHash,
      name: setup.data.name,
      role: setup.data.role,
      isActive: true,
    });
  } catch (error) {
    if (error instanceof mongo.MongoServerError && error.code === 11000) return null;
    throw error;
  }
}

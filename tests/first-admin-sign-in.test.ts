import { afterEach, beforeEach, expect, it } from "vitest";
import { User } from "@/features/auth/model";

const email = "first-admin@example.com";
const password = "test-setup-passphrase";

async function signIn(address: string, passphrase: string, dashboardSetup = true) {
  const { authOptions } = await import("@/features/auth");
  const provider = authOptions.providers[0];
  if (provider.type !== "credentials") throw new Error("Expected credentials provider");

  return provider.options.authorize(
    { email: address, password: passphrase, dashboardSetup: String(dashboardSetup) },
    { headers: {}, query: {}, body: {}, method: "POST" },
  );
}

beforeEach(async () => {
  await User.deleteMany({});
});

afterEach(async () => {
  await User.deleteMany({});
});

it("creates the first admin with the submitted dashboard credentials", async () => {
  await expect(signIn(email, "short")).rejects.toThrow("Invalid email or password");
  await expect(signIn("invalid-email", password)).rejects.toThrow("Invalid email or password");
  expect(await User.countDocuments()).toBe(0);

  const admin = await signIn(email.toUpperCase(), password);
  expect(admin).toMatchObject({ email, role: "admin" });

  await expect(signIn(email, password)).resolves.toEqual(admin);
  await expect(signIn(email, "wrong-password")).rejects.toThrow("Invalid email or password");
  await expect(signIn("other-admin@example.com", password)).rejects.toThrow("Invalid email or password");
  expect(await User.countDocuments()).toBe(1);
});

it("does not create an admin from a portal sign-in or when a superadmin already exists", async () => {
  await expect(signIn(email, password, false)).rejects.toThrow("Invalid email or password");
  expect(await User.countDocuments()).toBe(0);

  await User.create({ email: "existing-admin@example.com", name: "Existing", password, role: "superadmin" });
  await expect(signIn(email, password)).rejects.toThrow("Invalid email or password");
  expect(await User.countDocuments()).toBe(1);
});

it("creates only one first admin for concurrent dashboard sign-ins", async () => {
  const results = await Promise.allSettled([
    signIn(email, password),
    signIn("other-admin@example.com", password),
  ]);
  expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  expect(await User.countDocuments()).toBe(1);
});

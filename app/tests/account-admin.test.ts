import { describe, it, expect, afterAll } from "vitest";

describe("kelola akun oleh admin (database in-memory)", () => {
  afterAll(async () => { const m = (await import("mongoose")).default; await m.disconnect(); });
  it("password sementara membuka akun terkunci; ganti email mengirim undangan baru ke alamat baru", async () => {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const srv = await MongoMemoryServer.create();
    process.env.MONGODB_URI = srv.getUri("akun");
    const { connectDB } = await import("@/lib/db"); await connectDB();
    const { User } = await import("@/models/User"), { Invitation } = await import("@/models/Access"), { Institution } = await import("@/models/Institution");
    const { createMember } = await import("@/lib/participants"), { setTemporaryPassword, updateAccountIdentity } = await import("@/lib/account-admin");
    const admin = await User.create({ email: "a@x.test", role: "admin", status: "active" });
    const inst = await Institution.create({ name: "Uji", code: "UJI", seats: 5 });
    const { userId } = await createMember(inst._id, { email: "lama@x.test" }, admin._id);

    await User.updateOne({ _id: userId }, { lockedAt: new Date(), loginFails: 5 });
    await setTemporaryPassword(userId, admin._id);
    const u = await User.findById(userId).select("+lockedAt +loginFails +passwordHash");
    expect(u!.lockedAt).toBeUndefined(); expect(u!.loginFails).toBe(0); expect(u!.passwordHash).toBeTruthy();

    expect(await updateAccountIdentity(userId, { email: "baru@x.test" }, admin._id)).toEqual({ reinvited: true });
    expect((await Invitation.find({ userId, status: "pending" }).lean()).map((i) => i.email)).toEqual(["baru@x.test"]);
    await Invitation.updateMany({ userId }, { status: "used" });
    expect(await updateAccountIdentity(userId, { email: "lain@x.test" }, admin._id)).toEqual({ reinvited: false }); // undangan sudah dipakai
    await srv.stop();
  }, 60_000);
});

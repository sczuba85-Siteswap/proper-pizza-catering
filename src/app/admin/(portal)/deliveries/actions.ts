"use server";
import { eq } from "drizzle-orm";
import { db, s } from "@/db";
import { adminAction, bool, optStr, str } from "@/lib/admin";
import { audit } from "@/lib/auth";

export async function saveDriver(fd: FormData) {
  await adminAction("deliveries.manage", "/admin/deliveries#drivers", async (u) => {
    const id = optStr(fd, "id"), name = str(fd, "name").slice(0, 120), phone = optStr(fd, "phone");
    if (!name) throw new Error("Enter the driver's name.");
    if (id) await db.update(s.drivers).set({ name, phone, active: bool(fd, "active") }).where(eq(s.drivers.id, id));
    else await db.insert(s.drivers).values({ name, phone, isDemo: u.trainingMode });
    await audit(u.id, id ? "driver.update" : "driver.create", "driver", id, { name }, u.trainingMode);
    return id ? "Driver updated." : "Driver added.";
  });
}

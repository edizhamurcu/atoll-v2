"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { fromZonedTime } from "date-fns-tz";
import { db } from "@/lib/db";
import { audit, login, logout, requireAdmin } from "@/server/admin/auth";
import { createBlock, manualBooking, reassignVehicle, setStatus, TRANSITIONS } from "@/server/admin/ops";
import { BookingError } from "@/server/booking";
import { getLang, LANG_COOKIE } from "./i18n";
import type { BookingStatus } from "@/generated/prisma/client";

export type ActionState = { error?: string; ok?: string; email?: string } | null;
const TZ = process.env.BUSINESS_TZ ?? "Asia/Famagusta";
const local = (d: string, t: string) => fromZonedTime(`${d}T${t}:00`, TZ);
const TR: Record<string, string> = {
  SOLD_OUT: "Bu modelden bu tarihlerde boş araç yok.",
  INVALID_RANGE: "İade tarihi alıştan sonra olmalı.",
  INVALID_DATE: "Geçersiz tarih.",
  LEAD_TIME: "Alış zamanı geçmişte olamaz.",
  TOO_FAR: "Rezervasyon en fazla 18 ay ileri alınabilir.",
  MIN_DAYS: "Minimum kiralama süresinin altında.",
  MAX_DAYS: "Maksimum kiralama süresi aşıldı.",
  MODEL_NOT_FOUND: "Araç modeli bulunamadı.",
  LOCATION_NOT_FOUND: "Lokasyon bulunamadı.",
  EXTRA_NOT_FOUND: "Ekstra bulunamadı.",
  BAD_EXTRA_QTY: "Ekstra adedi geçersiz.",
};
const EN: Record<string, string> = {
  SOLD_OUT: "No vehicle of this model is free for these dates.",
  INVALID_RANGE: "The end date must be after the start.",
  INVALID_DATE: "Invalid date.",
  LEAD_TIME: "Pick-up time cannot be in the past.",
  TOO_FAR: "Bookings can be made at most 18 months ahead.",
  MIN_DAYS: "Below the minimum rental period.",
  MAX_DAYS: "Maximum rental period exceeded.",
  MODEL_NOT_FOUND: "Vehicle model not found.",
  LOCATION_NOT_FOUND: "Location not found.",
  EXTRA_NOT_FOUND: "Extra not found.",
  BAD_EXTRA_QTY: "Invalid extra quantity.",
  NOT_FOUND: "Booking not found.",
  BAD_TRANSITION: "This status change is not allowed.",
  CONFLICT: "The booking changed in the meantime, refresh the page.",
  BAD_VEHICLE: "This vehicle does not belong to the booked model.",
};
const fail = async (e: unknown): Promise<ActionState> => {
  const en = (await getLang()) === "en";
  if (e instanceof BookingError) {
    if (!en) return { error: TR[e.code] ?? e.message };
    const clash = /Bu aralıkta rezervasyon var: (\S+?)\./.exec(e.message);
    if (e.code === "OVERLAP") return { error: clash ? `There is a booking in this range: ${clash[1]}. Change the vehicle first.` : "The vehicle is already booked for these dates." };
    const blocked = /bloklu: (.*)$/.exec(e.message);
    if (e.code === "BLOCKED") return { error: `The vehicle is blocked for these dates: ${blocked?.[1] ?? ""}` };
    return { error: EN[e.code] ?? e.message };
  }
  if (e instanceof z.ZodError) return { error: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ") };
  console.error("[admin]", e instanceof Error ? e.message : e);
  return { error: en ? "An unexpected error occurred" : "Beklenmeyen bir hata oldu" };
};

export async function setLangAction(f: FormData) {
  const lang = f.get("lang") === "en" ? "en" : "tr";
  (await cookies()).set(LANG_COOKIE, lang, { path: "/admin", maxAge: 31_536_000, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  refresh();
}

export async function loginAction(_: ActionState, f: FormData): Promise<ActionState> {
  const email = String(f.get("email") ?? ""), password = String(f.get("password") ?? "");
  const r = await login(email, password);
  // React resets uncontrolled fields after an action: echo the email back so it is kept.
  const en = (await getLang()) === "en";
  if (r === "LOCKED") return { error: en ? "Too many failed attempts. Try again in 15 minutes." : "Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.", email };
  if (r === "RATE_LIMITED") return { error: en ? "Too many attempts. Please wait a moment." : "Çok fazla deneme. Biraz bekleyin.", email };
  if (r) return { error: en ? "Incorrect e-mail or password." : "E-posta veya şifre hatalı.", email };
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

export async function statusAction(_: ActionState, f: FormData): Promise<ActionState> {
  const a = await requireAdmin();
  try {
    const ref = z.string().regex(/^ATL-[A-Z0-9]+$/).parse(f.get("ref"));
    const next = z.enum(Object.keys(TRANSITIONS) as [BookingStatus, ...BookingStatus[]]).parse(f.get("status"));
    const b = await setStatus(ref, next);
    await audit(a.id, `status:${b.status}->${next}`, "Booking", b.id);
    refresh();
    return { ok: (await getLang()) === "en" ? "Status updated" : "Durum güncellendi" };
  } catch (e) {
    return fail(e);
  }
}

export async function reassignAction(_: ActionState, f: FormData): Promise<ActionState> {
  const a = await requireAdmin();
  try {
    const ref = z.string().parse(f.get("ref"));
    const vehicleId = z.string().min(1).parse(f.get("vehicleId"));
    const r = await reassignVehicle(ref, vehicleId);
    await audit(a.id, "reassign", "Booking", r.id, r);
    refresh();
    return { ok: (await getLang()) === "en" ? "Vehicle changed" : "Araç değiştirildi" };
  } catch (e) {
    return fail(e);
  }
}

const blockSchema = z.object({ vehicleId: z.string().min(1), startDate: z.string(), startTime: z.string(), endDate: z.string(), endTime: z.string(), reason: z.string().trim().min(2).max(120) });
export async function blockAction(_: ActionState, f: FormData): Promise<ActionState> {
  const a = await requireAdmin();
  try {
    const v = blockSchema.parse(Object.fromEntries(f));
    const blk = await createBlock(v.vehicleId, local(v.startDate, v.startTime), local(v.endDate, v.endTime), v.reason);
    await audit(a.id, "block_create", "Vehicle", v.vehicleId, { blockId: blk.id, reason: v.reason });
    refresh();
    return { ok: (await getLang()) === "en" ? "Block added" : "Blokaj eklendi" };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteBlockAction(f: FormData) {
  const a = await requireAdmin();
  const id = z.string().parse(f.get("id"));
  const b = await db.vehicleBlock.delete({ where: { id } });
  await audit(a.id, "block_delete", "Vehicle", b.vehicleId, { blockId: id });
  refresh();
}

export async function vehicleStatusAction(f: FormData) {
  const a = await requireAdmin();
  const id = z.string().parse(f.get("id"));
  const status = z.enum(["ACTIVE", "MAINTENANCE", "RETIRED"]).parse(f.get("status"));
  await db.vehicle.update({ where: { id }, data: { status } });
  await audit(a.id, `vehicle_status:${status}`, "Vehicle", id);
  refresh();
}

const manualSchema = z.object({
  modelSlug: z.string().min(1), pickupLocation: z.string().min(1), returnLocation: z.string().min(1),
  pickupDate: z.string(), pickupTime: z.string(), returnDate: z.string(), returnTime: z.string(),
  firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80),
  email: z.email(), phone: z.string().trim().min(7).max(20), notes: z.string().max(1000).optional(),
});
export async function manualBookingAction(_: ActionState, f: FormData): Promise<ActionState> {
  const a = await requireAdmin();
  let ref: string;
  try {
    const v = manualSchema.parse(Object.fromEntries(f));
    const extras = [...f.entries()].filter(([k, val]) => k.startsWith("extra_") && Number(val) > 0).map(([k, val]) => ({ code: k.slice(6), quantity: Number(val) }));
    const b = await manualBooking({
      modelSlug: v.modelSlug, pickupLocation: v.pickupLocation, returnLocation: v.returnLocation,
      pickupAt: local(v.pickupDate, v.pickupTime), returnAt: local(v.returnDate, v.returnTime), extras, locale: "en",
      customer: { firstName: v.firstName, lastName: v.lastName, email: v.email, phone: v.phone, notes: v.notes },
    });
    await audit(a.id, "manual_booking", "Booking", b.id, { ref: b.ref });
    ref = b.ref;
  } catch (e) {
    return fail(e);
  }
  redirect(`/admin/bookings/${ref}`);
}

export async function reviewDecisionAction(f: FormData) {
  const a = await requireAdmin();
  const id = z.string().min(5).max(40).parse(f.get("id"));
  const status = z.enum(["APPROVED", "REJECTED", "PENDING"]).parse(f.get("status"));
  const { decideReview } = await import("@/server/reviews");
  const r = await decideReview(id, status);
  await audit(a.id, `review:${status}`, "Review", r.id);
  refresh();
}

/* ---------- OSK service requests ---------- */

export async function serviceUpdateAction(f: FormData) {
  const a = await requireAdmin();
  const id = z.string().min(5).max(40).parse(f.get("id"));
  const status = z.enum(["RECEIVED", "SCHEDULED", "IN_PROGRESS", "READY", "DELIVERED", "CANCELLED"]).parse(f.get("status"));
  const note = z.string().trim().max(1000).parse(f.get("publicNote") ?? "");
  const r = await db.serviceRequest.update({ where: { id }, data: { status, publicNote: note || null } });
  await audit(a.id, `service:${status}`, "ServiceRequest", r.id);
  refresh();
}

/* ---------- OSK sales stock ---------- */

const saleData = (f: FormData) => {
  const g = (k: string) => {
    const v = f.get(k);
    return typeof v === "string" ? v : undefined;
  };
  return {
    make: g("make"), model: g("model"), year: g("year"), mileageKm: g("mileageKm"), fuel: g("fuel"), transmission: g("transmission"),
    bodyType: g("bodyType") ?? "", colour: g("colour") || undefined, price: g("price") || undefined, note: g("note") || undefined, sortOrder: g("sortOrder") || 0,
  };
};

export async function saleCarSaveAction(_: ActionState, f: FormData): Promise<ActionState> {
  const a = await requireAdmin();
  try {
    const { SaleCarInput } = await import("@/server/sales");
    const v = SaleCarInput.parse(saleData(f));
    const data = { ...v, bodyType: v.bodyType ?? null, colour: v.colour || null, note: v.note || null, price: v.price ? v.price : null };
    const id = f.get("id");
    if (typeof id === "string" && id) {
      await db.saleCar.update({ where: { id }, data });
      await audit(a.id, "sale_update", "SaleCar", id);
    } else {
      const c = await db.saleCar.create({ data });
      await audit(a.id, "sale_create", "SaleCar", c.id);
    }
    refresh();
    return { ok: (await getLang()) === "en" ? "Saved" : "Kaydedildi" };
  } catch (e) {
    return fail(e);
  }
}

export async function saleCarStatusAction(f: FormData) {
  const a = await requireAdmin();
  const id = z.string().min(5).max(40).parse(f.get("id"));
  const status = z.enum(["AVAILABLE", "RESERVED", "SOLD", "HIDDEN"]).parse(f.get("status"));
  await db.saleCar.update({ where: { id }, data: { status, soldAt: status === "SOLD" ? new Date() : null } });
  await audit(a.id, `sale_status:${status}`, "SaleCar", id);
  refresh();
}

export async function saleCarPhotoDeleteAction(f: FormData) {
  const a = await requireAdmin();
  const id = z.string().min(5).max(40).parse(f.get("id"));
  const file = z.string().regex(/^[a-z0-9]{16}\.webp$/).parse(f.get("file"));
  const { deleteStockPhoto } = await import("@/server/sales");
  const car = await db.saleCar.findUniqueOrThrow({ where: { id } });
  await db.saleCar.update({ where: { id }, data: { photos: car.photos.filter((p) => p !== file) } });
  await deleteStockPhoto(file);
  await audit(a.id, "sale_photo_delete", "SaleCar", id, { file });
  refresh();
}

export async function saleCarPhotoFirstAction(f: FormData) {
  await requireAdmin();
  const id = z.string().min(5).max(40).parse(f.get("id"));
  const file = z.string().regex(/^[a-z0-9]{16}\.webp$/).parse(f.get("file"));
  const car = await db.saleCar.findUniqueOrThrow({ where: { id } });
  await db.saleCar.update({ where: { id }, data: { photos: [file, ...car.photos.filter((p) => p !== file)] } });
  refresh();
}

export async function saleCarDeleteAction(f: FormData) {
  const a = await requireAdmin("owner");
  const id = z.string().min(5).max(40).parse(f.get("id"));
  const { deleteStockPhoto } = await import("@/server/sales");
  const car = await db.saleCar.delete({ where: { id } });
  await Promise.all(car.photos.map(deleteStockPhoto));
  await audit(a.id, "sale_delete", "SaleCar", id, { make: car.make, model: car.model });
  refresh();
}

/* ---------- AI assistant ---------- */

export async function assistantSwitchAction(f: FormData) {
  const a = await requireAdmin("owner");
  const on = z.enum(["on", "off"]).parse(f.get("state")) === "on";
  const { setAdminSwitch } = await import("@/server/chat/config");
  await setAdminSwitch(on);
  await audit(a.id, `assistant:${on ? "on" : "off"}`, "Setting", "chat.enabled");
  refresh();
}

export async function assistantRequestAction(f: FormData) {
  const a = await requireAdmin();
  const id = z.string().min(5).max(40).parse(f.get("id"));
  const status = z.enum(["HANDLED", "CANCELLED", "SUBMITTED"]).parse(f.get("status"));
  // Drafts belong to the visitor until they confirm; staff only act on submitted requests.
  await db.chatRequest.updateMany({ where: { id, status: { not: "DRAFT" } }, data: { status, decidedAt: status === "SUBMITTED" ? null : new Date() } });
  await audit(a.id, `assistant-request:${status}`, "ChatRequest", id);
  refresh();
}

export async function assistantPurgeAction() {
  const a = await requireAdmin("owner");
  const { purgeOld } = await import("@/server/chat/store");
  const n = await purgeOld(undefined, true);
  await audit(a.id, "assistant:purge", "ChatSession", null, { deleted: n });
  refresh();
}

import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "asalvest_member";
const DAYS = 7;

function secret() {
  const s = process.env.MEMBER_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s) throw new Error("MEMBER_SESSION_SECRET is not set.");
  return s;
}
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

export async function setMemberSession(memberId: string) {
  const exp = Date.now() + DAYS * 86_400_000;
  const value = `${Buffer.from(memberId).toString("base64url")}.${exp}`;
  (await cookies()).set(COOKIE, `${value}.${sign(value)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/member", maxAge: DAYS * 86400,
  });
}

export async function getMemberSession(): Promise<string | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, exp, sig] = raw.split(".");
  if (!id || !exp || !sig) return null;
  const expected = Buffer.from(sign(`${id}.${exp}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(exp) < Date.now()) return null;
  return Buffer.from(id, "base64url").toString();
}

export async function clearMemberSession() {
  (await cookies()).delete({ name: COOKIE, path: "/member" });
}

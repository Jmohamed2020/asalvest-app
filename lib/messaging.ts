import "server-only";

/**
 * Bulk SMS / WhatsApp connector.
 *
 * Works in two modes (set MESSAGING_MODE in your environment):
 *  - "mock" (default): nothing is sent; every message is logged as "Simulated".
 *  - "live": SMS goes through Africa's Talking, WhatsApp through the
 *    WhatsApp Cloud API (Meta) or Twilio, using the keys below.
 *
 * Environment variables:
 *   AFRICASTALKING_USERNAME, AFRICASTALKING_API_KEY, AFRICASTALKING_SENDER_ID (optional)
 *   WHATSAPP_PROVIDER = "cloud" (default) or "twilio"
 *   WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID            (WhatsApp Cloud API)
 *   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM  (Twilio)
 */

export type Channel = "sms" | "whatsapp";
export interface SendResult {
  status: "Sent" | "Failed" | "Simulated";
  provider: string;
  providerMessageId?: string;
  error?: string;
}

export function messagingMode(): "mock" | "live" {
  return process.env.MESSAGING_MODE === "live" ? "live" : "mock";
}

export function channelConfigured(channel: Channel): boolean {
  if (channel === "sms") return !!(process.env.AFRICASTALKING_API_KEY && process.env.AFRICASTALKING_USERNAME);
  if ((process.env.WHATSAPP_PROVIDER ?? "cloud") === "twilio") {
    return !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM);
  }
  return !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

/** Turns "0722 000 000" or "722000000" into "+254722000000". */
export function normalizeKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  let d = digits.startsWith("+") ? digits.slice(1) : digits;
  if (d.startsWith("0")) d = "254" + d.slice(1);
  else if (/^[17]\d{8}$/.test(d)) d = "254" + d;
  if (!/^254[17]\d{8}$/.test(d)) return null;
  return "+" + d;
}

async function sendAfricasTalking(to: string, message: string): Promise<SendResult> {
  const username = process.env.AFRICASTALKING_USERNAME!;
  const base = username === "sandbox" ? "https://api.sandbox.africastalking.com" : "https://api.africastalking.com";
  const body = new URLSearchParams({ username, to, message });
  if (process.env.AFRICASTALKING_SENDER_ID) body.set("from", process.env.AFRICASTALKING_SENDER_ID);
  const res = await fetch(`${base}/version1/messaging`, {
    method: "POST",
    headers: { apiKey: process.env.AFRICASTALKING_API_KEY!, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const text = await res.text();
  if (!res.ok) return { status: "Failed", provider: "africastalking", error: `HTTP ${res.status}: ${text.slice(0, 200)}` };
  try {
    const json = JSON.parse(text);
    const r = json?.SMSMessageData?.Recipients?.[0];
    if (r && (r.statusCode === 100 || r.statusCode === 101 || r.statusCode === 102)) {
      return { status: "Sent", provider: "africastalking", providerMessageId: r.messageId };
    }
    return { status: "Failed", provider: "africastalking", error: r?.status ?? json?.SMSMessageData?.Message ?? "Unknown response" };
  } catch {
    return { status: "Failed", provider: "africastalking", error: text.slice(0, 200) };
  }
}

async function sendWhatsAppCloud(to: string, message: string): Promise<SendResult> {
  const res = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: to.replace("+", ""), type: "text", text: { body: message } }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { status: "Failed", provider: "whatsapp-cloud", error: json?.error?.message ?? `HTTP ${res.status}` };
  return { status: "Sent", provider: "whatsapp-cloud", providerMessageId: json?.messages?.[0]?.id };
}

async function sendTwilioWhatsApp(to: string, message: string): Promise<SendResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const from = process.env.TWILIO_WHATSAPP_FROM!;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ From: from.startsWith("whatsapp:") ? from : `whatsapp:${from}`, To: `whatsapp:${to}`, Body: message }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { status: "Failed", provider: "twilio", error: json?.message ?? `HTTP ${res.status}` };
  return { status: "Sent", provider: "twilio", providerMessageId: json?.sid };
}

/** Sends one message. In mock mode (or if keys are missing) nothing leaves the app. */
export async function sendMessage(channel: Channel, rawPhone: string, message: string): Promise<SendResult & { to: string }> {
  const to = normalizeKenyanPhone(rawPhone);
  if (!to) return { status: "Failed", provider: "none", error: `Invalid phone number: ${rawPhone}`, to: rawPhone };
  if (messagingMode() === "mock") return { status: "Simulated", provider: "mock", to };
  if (!channelConfigured(channel)) {
    return { status: "Failed", provider: "none", error: `${channel === "sms" ? "SMS" : "WhatsApp"} keys are not set`, to };
  }
  try {
    if (channel === "sms") return { ...(await sendAfricasTalking(to, message)), to };
    const r = (process.env.WHATSAPP_PROVIDER ?? "cloud") === "twilio" ? await sendTwilioWhatsApp(to, message) : await sendWhatsAppCloud(to, message);
    return { ...r, to };
  } catch (e) {
    return { status: "Failed", provider: channel, error: e instanceof Error ? e.message : String(e), to };
  }
}

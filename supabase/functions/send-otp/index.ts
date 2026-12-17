/**
 * Supabase Edge Function: send-otp
 * ------------------------------------------------------------------
 * Server-side OTP generator & real-time SMS dispatcher for DailyCab Create Account.
 *
 * Supported SMS gateways (set ONE provider's secrets in Supabase Edge Function Secrets):
 *   1. Fast2SMS : FAST2SMS_API_KEY (optional: FAST2SMS_ROUTE='otp'|'q'|'dlt', FAST2SMS_SENDER_ID, FAST2SMS_MESSAGE_ID)
 *   2. 2Factor  : TWOFACTOR_API_KEY (optional: TWOFACTOR_TEMPLATE_NAME)
 *   3. MSG91    : MSG91_AUTH_KEY, MSG91_TEMPLATE_ID
 *   4. Twilio   : TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function extractGatewayError(data: Record<string, unknown>, fallback: string): string {
  const msg = data?.message;
  if (Array.isArray(msg) && msg.length > 0) return String(msg[0]);
  if (typeof msg === "string" && msg.trim()) return msg.trim();
  if (typeof data?.Details === "string" && data.Details.trim()) return data.Details.trim();
  return fallback;
}

async function dispatchSms(cleanPhone: string, otp: string): Promise<{ delivered: boolean; provider?: string; error?: string }> {
  const fast2smsKey = Deno.env.get("FAST2SMS_API_KEY");
  const twoFactorKey = Deno.env.get("TWOFACTOR_API_KEY");
  const msg91Key = Deno.env.get("MSG91_AUTH_KEY");
  const msg91Tpl = Deno.env.get("MSG91_TEMPLATE_ID");
  const twilioSid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const twilioToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  const twilioFrom = Deno.env.get("TWILIO_FROM");

  if (fast2smsKey) {
    const messageId = Deno.env.get("FAST2SMS_MESSAGE_ID") || "";
    const route = Deno.env.get("FAST2SMS_ROUTE") || (messageId ? "dlt" : "q");
    const payload: Record<string, string> =
      route === "dlt"
        ? {
            route: "dlt",
            sender_id: Deno.env.get("FAST2SMS_SENDER_ID") || "DLYCAB",
            message: messageId,
            variables_values: otp,
            numbers: cleanPhone,
          }
        : route === "otp"
        ? {
            route: "otp",
            variables_values: otp,
            numbers: cleanPhone,
          }
        : {
            route: "q",
            message: `Your DailyCab verification OTP is ${otp}. Valid for 5 minutes.`,
            numbers: cleanPhone,
          };

    const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
      method: "POST",
      headers: { authorization: fast2smsKey, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const rawText = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(rawText);
    } catch {
      data = { message: rawText };
    }
    if (!res.ok || data.return === false) {
      const reason = extractGatewayError(data, `Fast2SMS HTTP ${res.status}`);
      console.error("[send-otp] Fast2SMS failed", { status: res.status, route, response: data });
      return { delivered: false, provider: "fast2sms", error: reason };
    }
    return { delivered: true, provider: "fast2sms" };
  }

  if (twoFactorKey) {
    const tpl = Deno.env.get("TWOFACTOR_TEMPLATE_NAME");
    const url = tpl
      ? `https://2factor.in/API/V1/${encodeURIComponent(twoFactorKey)}/SMS/+91${cleanPhone}/${encodeURIComponent(otp)}/${encodeURIComponent(tpl)}`
      : `https://2factor.in/API/V1/${encodeURIComponent(twoFactorKey)}/SMS/+91${cleanPhone}/${encodeURIComponent(otp)}`;
    const res = await fetch(url);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.Status !== "Success") {
      const reason = extractGatewayError(data, `2Factor HTTP ${res.status}`);
      console.error("[send-otp] 2Factor failed", { status: res.status, response: data });
      return { delivered: false, provider: "2factor", error: reason };
    }
    return { delivered: true, provider: "2factor" };
  }

  if (msg91Key && msg91Tpl) {
    const res = await fetch("https://control.msg91.com/api/v5/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json", authkey: msg91Key },
      body: JSON.stringify({
        template_id: msg91Tpl,
        mobile: `91${cleanPhone}`,
        otp,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.type === "error") {
      const reason = extractGatewayError(data, `MSG91 HTTP ${res.status}`);
      console.error("[send-otp] MSG91 failed", { status: res.status, response: data });
      return { delivered: false, provider: "msg91", error: reason };
    }
    return { delivered: true, provider: "msg91" };
  }

  if (twilioSid && twilioToken && twilioFrom) {
    const form = new URLSearchParams({
      To: `+91${cleanPhone}`,
      From: twilioFrom,
      Body: `Your DailyCab verification OTP is ${otp}. Valid for 5 minutes.`,
    });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${twilioSid}:${twilioToken}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const reason = extractGatewayError(data, `Twilio HTTP ${res.status}`);
      console.error("[send-otp] Twilio failed", { status: res.status, response: data });
      return { delivered: false, provider: "twilio", error: reason };
    }
    return { delivered: true, provider: "twilio" };
  }

  return { delivered: false };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { phone, purpose } = await req.json();
    const otpPurpose = purpose === "forgot_pin" ? "forgot_pin" : "signup";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data, error } = await adminClient.rpc("dailycab_request_phone_otp", {
      p_phone: phone,
      p_purpose: otpPurpose,
    });

    if (error || !data?.ok) {
      return jsonResponse({ ok: false, error: error?.message || data?.error || "Failed to generate OTP." }, 400);
    }

    const otp = String(data.test_otp || "");
    const cleanPhone = String(data.phone || "");
    const liveSmsEnabled = Deno.env.get("ENABLE_LIVE_SMS") === "true";

    if (!liveSmsEnabled) {
      return jsonResponse({
        ok: true,
        phone: cleanPhone,
        expires_in: data.expires_in,
        sms_delivered: false,
        test_otp: otp,
      });
    }

    const sms = await dispatchSms(cleanPhone, otp);

    if (sms.provider && !sms.delivered) {
      await adminClient.from("phone_otps").delete().eq("phone", cleanPhone);
      console.error("[send-otp] Returning generic 502 error to client after provider failure", {
        phone: cleanPhone,
        provider: sms.provider,
        reason: sms.error,
      });
      return jsonResponse({ ok: false, error: "Unable to send OTP right now. Please try again in a few moments." }, 502);
    }

    return jsonResponse({
      ok: true,
      phone: cleanPhone,
      expires_in: data.expires_in,
      sms_delivered: sms.delivered,
      ...(sms.provider ? { provider: sms.provider } : { test_otp: otp }),
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});

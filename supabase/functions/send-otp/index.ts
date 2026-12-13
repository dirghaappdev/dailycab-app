/**
 * Supabase Edge Function: send-otp
 * ------------------------------------------------------------------
 * Optional server-side SMS dispatcher for production +91 mobile OTPs.
 * Deploy with:
 *   supabase functions deploy send-otp --no-verify-jwt
 *
 * Configure ONE SMS gateway secret in Supabase Dashboard -> Edge Functions -> Secrets:
 *   - MSG91:    MSG91_AUTH_KEY, MSG91_TEMPLATE_ID
 *   - Fast2SMS: FAST2SMS_API_KEY
 *   - Twilio:   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM
 */
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { phone } = await req.json();
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data, error } = await adminClient.rpc("dailycab_request_phone_otp", {
      p_phone: phone,
    });

    if (error || !data?.ok) {
      return new Response(
        JSON.stringify({ ok: false, error: error?.message || data?.error || "Failed to generate OTP." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const otp = String(data.test_otp || "");
    const cleanPhone = String(data.phone || "");
    let smsDelivered = false;

    const msg91Key = Deno.env.get("MSG91_AUTH_KEY");
    const msg91Tpl = Deno.env.get("MSG91_TEMPLATE_ID");
    const fast2smsKey = Deno.env.get("FAST2SMS_API_KEY");
    const twilioSid = Deno.env.get("TWILIO_ACCOUNT_SID");
    const twilioToken = Deno.env.get("TWILIO_AUTH_TOKEN");
    const twilioFrom = Deno.env.get("TWILIO_FROM");

    if (msg91Key && msg91Tpl) {
      await fetch("https://control.msg91.com/api/v5/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json", authkey: msg91Key },
        body: JSON.stringify({
          template_id: msg91Tpl,
          mobile: `91${cleanPhone}`,
          otp,
        }),
      });
      smsDelivered = true;
    } else if (fast2smsKey) {
      await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: { authorization: fast2smsKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          route: "otp",
          variables_values: otp,
          numbers: cleanPhone,
        }),
      });
      smsDelivered = true;
    } else if (twilioSid && twilioToken && twilioFrom) {
      const form = new URLSearchParams({
        To: `+91${cleanPhone}`,
        From: twilioFrom,
        Body: `Your DailyCab verification OTP is ${otp}. Valid for 5 minutes.`,
      });
      await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${btoa(`${twilioSid}:${twilioToken}`)}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form,
      });
      smsDelivered = true;
    }

    return new Response(
      JSON.stringify({
        ok: true,
        phone: cleanPhone,
        expires_in: data.expires_in,
        sms_delivered: smsDelivered,
        ...(smsDelivered ? {} : { test_otp: otp }),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : "Unexpected error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

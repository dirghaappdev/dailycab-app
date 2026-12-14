/**
 * Supabase Edge Function: send-push
 * ------------------------------------------------------------------
 * Dispatches real-time mobile push notifications from `public.notifications`
 * to registered devices in `public.device_push_tokens`.
 *
 * Supported providers:
 *   1. Firebase Cloud Messaging (FCM HTTP v1) — Android / iOS native / Capacitor / Flutter
 *      Secret: FIREBASE_SERVICE_ACCOUNT_JSON (Firebase Service Account JSON string)
 *   2. Expo Push API — React Native / Expo apps (`ExponentPushToken[...]`)
 *      Optional Secret: EXPO_ACCESS_TOKEN
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { JWT } from "npm:google-auth-library@9";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function reply(obj: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

async function getFcm() {
  const raw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
  if (!raw) return null;
  const sa = JSON.parse(raw);
  const c = new JWT({
    email: sa.client_email,
    key: String(sa.private_key || "").replace(/\\n/g, String.fromCharCode(10)),
    scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
  });
  const t = await c.authorize();
  return { token: t.access_token || "", projectId: String(sa.project_id) };
}

function toData(n: {
  id: string;
  event_type?: string;
  reference_id?: string | null;
  data?: Record<string, unknown> | null;
}) {
  const out: Record<string, string> = {
    notificationId: String(n.id),
    eventType: String(n.event_type || "general"),
  };
  if (n.reference_id) out.referenceId = String(n.reference_id);
  if (n.data) {
    for (const k of Object.keys(n.data)) {
      const v = n.data[k];
      if (v !== undefined && v !== null) {
        out[k] = typeof v === "string" ? v : JSON.stringify(v);
      }
    }
  }
  return out;
}

async function postFcm(
  dev: { token: string },
  n: { id: string; title: string; body: string; event_type?: string; reference_id?: string | null; data?: Record<string, unknown> | null },
  creds: { token: string; projectId: string }
) {
  const url = "https://fcm.googleapis.com/v1/projects/" + creds.projectId + "/messages:send";
  const r = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + creds.token,
    },
    body: JSON.stringify({
      message: {
        token: dev.token,
        notification: { title: n.title, body: n.body },
        data: toData(n),
        android: {
          priority: "HIGH",
          notification: { channel_id: "dailycab_alerts", sound: "default" },
        },
        apns: {
          payload: { aps: { sound: "default", badge: 1 } },
        },
      },
    }),
  });
  const d = await r.json().catch(() => ({}));
  if (r.ok) return { ok: true };
  const code = String(d?.error?.details?.[0]?.errorCode || d?.error?.status || "");
  return {
    ok: false,
    deactivate: code === "UNREGISTERED" || code === "INVALID_ARGUMENT",
    error: String(d?.error?.message || "FCM " + r.status),
  };
}

async function postExpo(
  dev: { token: string },
  n: { id: string; title: string; body: string; event_type?: string; reference_id?: string | null; data?: Record<string, unknown> | null }
) {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  const sec = Deno.env.get("EXPO_ACCESS_TOKEN");
  if (sec) h.Authorization = "Bearer " + sec;
  const r = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: h,
    body: JSON.stringify({
      to: dev.token,
      sound: "default",
      title: n.title,
      body: n.body,
      data: toData(n),
    }),
  });
  const d = await r.json().catch(() => ({}));
  const tk = Array.isArray(d?.data) ? d.data[0] : d?.data;
  if (r.ok && tk?.status === "ok") return { ok: true };
  return {
    ok: false,
    deactivate: tk?.details?.error === "DeviceNotRegistered",
    error: String(tk?.message || "Expo " + r.status),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );
    const body = await req.json().catch(() => ({}));
    let targets = [];

    if (body?.record?.id) {
      targets = [body.record];
    } else if (body?.notification_id) {
      const q = await admin
        .from("notifications")
        .select("id, user_id, title, body, event_type, reference_id, data, push_status")
        .eq("id", body.notification_id)
        .eq("push_status", "pending")
        .limit(1);
      targets = q.data || [];
    } else {
      const lim = Math.min(Math.max(Number(body?.limit || 25), 1), 50);
      const q = await admin
        .from("notifications")
        .select("id, user_id, title, body, event_type, reference_id, data, push_status")
        .eq("push_status", "pending")
        .order("created_at", { ascending: true })
        .limit(lim);
      targets = q.data || [];
    }

    if (targets.length === 0) return reply({ ok: true, processed: 0, sent: 0 });

    let creds: { token: string; projectId: string } | null = null;
    let credsErr = "";
    try {
      creds = await getFcm();
    } catch (e) {
      credsErr = String((e as Error)?.message || "FCM config error");
    }

    let sent = 0;
    for (const n of targets) {
      const dq = await admin
        .from("device_push_tokens")
        .select("id, token, platform, provider")
        .eq("user_id", n.user_id)
        .eq("is_active", true);
      const devs = dq.data || [];

      if (devs.length === 0) {
        await admin
          .from("notifications")
          .update({ push_status: "no_token", push_error: null })
          .eq("id", n.id);
        continue;
      }

      let okAny = false;
      let skipped = true;
      const errs: string[] = [];

      for (const dev of devs) {
        const isExpo =
          dev.provider === "expo" ||
          dev.token.startsWith("ExponentPushToken[") ||
          dev.token.startsWith("ExpoPushToken[");

        if (isExpo) {
          skipped = false;
          const r = await postExpo(dev, n);
          if (r.ok) okAny = true;
          else {
            if (r.deactivate) {
              await admin.from("device_push_tokens").update({ is_active: false }).eq("id", dev.id);
            }
            if (r.error) errs.push(r.error);
          }
        } else if (dev.provider === "fcm") {
          if (!creds) {
            errs.push(credsErr || "FIREBASE_SERVICE_ACCOUNT_JSON not set");
            continue;
          }
          skipped = false;
          const r = await postFcm(dev, n, creds);
          if (r.ok) okAny = true;
          else {
            if (r.deactivate) {
              await admin.from("device_push_tokens").update({ is_active: false }).eq("id", dev.id);
            }
            if (r.error) errs.push(r.error);
          }
        }
      }

      if (okAny) {
        sent += 1;
        await admin.from("notifications").update({ push_status: "sent", push_error: null }).eq("id", n.id);
      } else if (skipped) {
        await admin
          .from("notifications")
          .update({ push_status: "skipped", push_error: errs[0] || "Provider not configured" })
          .eq("id", n.id);
      } else {
        await admin
          .from("notifications")
          .update({ push_status: "failed", push_error: errs.join("; ").slice(0, 500) })
          .eq("id", n.id);
      }
    }

    return reply({ ok: true, processed: targets.length, sent });
  } catch (err) {
    return reply({ ok: false, error: String((err as Error)?.message || "Unexpected error") }, 500);
  }
});

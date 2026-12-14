import { verifyKey } from 'discord-interactions';
import { waitUntil } from '@vercel/functions';
import { processInteraction } from '../lib/bot.js';
import { COMMANDS } from '../lib/commands.js';
import { detectActiveAiProvider } from '../lib/ai-agent.js';

/**
 * ส่งคำตอบฉบับเต็มกลับไปแก้ไขข้อความ "กำลังคิด..." (@original) บน Discord
 * หลังจากตอบ Deferred Response ภายใน < 5ms แล้ว
 */
async function sendDiscordFollowup(appId, interactionToken, payloadFactory) {
  if (!appId || !interactionToken) return;
  const webhookUrl = `https://discord.com/api/v10/webhooks/${encodeURIComponent(
    appId
  )}/${encodeURIComponent(interactionToken)}/messages/@original`;

  let bodyPayload;
  try {
    bodyPayload = await payloadFactory();
  } catch (err) {
    console.error('Deferred AI task failed:', err);
    bodyPayload = {
      content: '⚠️ ขอโทษทีนะคะ ระบบใช้เวลาคิดนานเกินไปนิดนึง ลองกดหรือพิมพ์ใหม่อีกครั้งได้ไหมคะ? 🙏',
    };
  }

  // Discord API v10 ห้ามส่ง flags: 64 (EPHEMERAL) ตอน PATCH แก้ไข @original (จะติด HTTP 400 และขึ้นว่าบอทไม่ตอบสนอง!)
  const patchBody = { ...(bodyPayload || {}) };
  if (typeof patchBody.flags === 'number') {
    const allowedEditFlags = patchBody.flags & 4; // อนุญาตเฉพาะ SUPPRESS_EMBEDS (1 << 2)
    if (allowedEditFlags) {
      patchBody.flags = allowedEditFlags;
    } else {
      delete patchBody.flags;
    }
  }

  try {
    const res = await fetch(webhookUrl, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patchBody),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error(`Discord follow-up PATCH failed (${res.status}):`, errText.slice(0, 300));
      // ระบบซ่อมตัวเองอัตโนมัติ: หาก Embed/Component มีฟิลด์เกินกำหนด ให้ส่งข้อความสำรองทันที เพื่อไม่ให้ค้างว่า "ไม่ตอบสนองในเวลาที่กำหนด"
      const fallbackContent =
        patchBody.content ||
        patchBody.embeds?.[0]?.description?.slice(0, 1800) ||
        '⚠️ ระบบประมวลผลเสร็จแล้วแต่รูปแบบการ์ดยาวเกินกำหนด ลองกดอีกครั้งนะคะ 🙏';
      await fetch(webhookUrl, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: fallbackContent, embeds: [], components: [] }),
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Discord follow-up network error:', err);
  }
}

/**
 * GET /api/interactions
 * เช็คสถานะของ Endpoint และสมองกล AI ผ่านเบราว์เซอร์หรือหน้า Dashboard
 */
export async function GET() {
  const configured = Boolean(process.env.DISCORD_PUBLIC_KEY);
  const ai = detectActiveAiProvider();
  return Response.json({
    ok: true,
    version: '3.0.0',
    service: 'Discord Bot Interactions Endpoint (AstrBot AI Edition)',
    configured,
    commandsCount: COMMANDS.length,
    aiProvider: ai.label,
    message: configured
      ? 'Endpoint + AstrBot AI Agent พร้อมเชื่อมต่อกับ Discord!'
      : 'รอการตั้งค่า Environment Variable: DISCORD_PUBLIC_KEY',
  });
}

/**
 * POST /api/interactions
 * รับ Webhook Interaction จาก Discord พร้อมตรวจสอบลายเซ็น Ed25519 ทุกครั้ง
 */
export async function POST(request) {
  const publicKey = process.env.DISCORD_PUBLIC_KEY?.trim();
  if (!publicKey) {
    console.error('Missing DISCORD_PUBLIC_KEY environment variable');
    return Response.json(
      { error: 'Server misconfigured: Missing DISCORD_PUBLIC_KEY' },
      { status: 500 }
    );
  }

  const signature = request.headers.get('x-signature-ed25519') || '';
  const timestamp = request.headers.get('x-signature-timestamp') || '';

  if (!signature || !timestamp) {
    return Response.json({ error: 'Missing signature headers' }, { status: 401 });
  }

  const rawBody = await request.text();

  // สำคัญ: discord-interactions v4+ คืนค่า verifyKey เป็น Promise<boolean> ต้อง await เสมอ
  const isValidRequest = await verifyKey(rawBody, signature, timestamp, publicKey);
  if (!isValidRequest) {
    return Response.json({ error: 'Invalid request signature' }, { status: 401 });
  }

  let interaction;
  try {
    interaction = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  let followupFactory = null;
  let responsePayload;
  try {
    responsePayload = await processInteraction(interaction, {
      isSimulation: false,
      onDeferredFollowup: (fn) => {
        followupFactory = fn;
      },
    });
  } catch (err) {
    console.error('Error processing interaction:', err);
    return Response.json({
      type: 4,
      data: {
        content: '❌ เกิดข้อผิดพลาดขณะประมวลผลคำสั่ง ลองใหม่อีกครั้งนะคะ',
        flags: 64,
      },
    });
  }

  if (!responsePayload) {
    return Response.json({ error: 'Unknown interaction type' }, { status: 400 });
  }

  // หากเป็นคำสั่ง AI ที่ใช้เวลาคิด ให้ส่งงานต่อเข้า waitUntil() ของ Vercel แล้วตอบ Deferred ทันที!
  if (followupFactory && interaction.token) {
    const appId = interaction.application_id || process.env.DISCORD_APPLICATION_ID?.trim();
    const bgPromise = sendDiscordFollowup(appId, interaction.token, followupFactory);
    try {
      waitUntil(bgPromise);
    } catch {
      // fallback สำหรับสภาพแวดล้อมนอก Vercel (เช่น local dev server)
      bgPromise.catch((e) => console.error('Background follow-up error:', e));
    }
  }

  return Response.json(responsePayload, { status: 200 });
}

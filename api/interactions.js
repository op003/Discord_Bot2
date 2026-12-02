import { verifyKey } from 'discord-interactions';
import { processInteraction } from '../lib/bot.js';
import { COMMANDS } from '../lib/commands.js';

/**
 * GET /api/interactions
 * ใช้สำหรับเช็คสถานะของ Endpoint ผ่านเบราว์เซอร์หรือหน้า Dashboard
 * (Discord จะเรียกใช้งานจริงผ่าน POST พร้อมแนบ Ed25519 Signature)
 */
export async function GET() {
  const configured = Boolean(process.env.DISCORD_PUBLIC_KEY);
  return Response.json({
    ok: true,
    service: 'Discord Bot Interactions Endpoint',
    configured,
    commandsCount: COMMANDS.length,
    message: configured
      ? 'Endpoint พร้อมเชื่อมต่อกับ Discord Developer Portal!'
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

  let responsePayload;
  try {
    responsePayload = await processInteraction(interaction, { isSimulation: false });
  } catch (err) {
    console.error('Error processing interaction:', err);
    return Response.json({
      type: 4,
      data: {
        content: '❌ เกิดข้อผิดพลาดขณะประมวลผลคำสั่ง กรุณาลองใหม่อีกครั้งครับ',
        flags: 64,
      },
    });
  }

  if (!responsePayload) {
    return Response.json({ error: 'Unknown interaction type' }, { status: 400 });
  }

  return Response.json(responsePayload, { status: 200 });
}

import { processInteraction } from '../lib/bot.js';
import { COMMANDS } from '../lib/commands.js';

/**
 * GET /api/simulate
 * ส่งรายการคำสั่งและสถานะการตั้งค่าเบื้องต้นให้หน้าเว็บ Dashboard / Simulator
 */
export async function GET() {
  return Response.json({
    ok: true,
    configured: {
      hasApplicationId: Boolean(process.env.DISCORD_APPLICATION_ID),
      hasPublicKey: Boolean(process.env.DISCORD_PUBLIC_KEY),
      hasToken: Boolean(process.env.DISCORD_TOKEN),
    },
    commands: COMMANDS,
  });
}

/**
 * POST /api/simulate
 * จำลองการทำงานของคำสั่งและปุ่มกดบนหน้าเว็บ (ไม่เปิดเผยความลับใดๆ ของบอท)
 */
export async function POST(request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const result = processInteraction(payload);
  if (!result) {
    return Response.json({ error: 'Unsupported simulated interaction' }, { status: 400 });
  }

  return Response.json(result, { status: 200 });
}

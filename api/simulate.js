import { processInteraction } from '../lib/bot.js';
import { COMMANDS } from '../lib/commands.js';

/**
 * GET /api/simulate
 * ส่งรายการคำสั่งและสถานะการตั้งค่าเบื้องต้นให้หน้าเว็บ Dashboard / Simulator
 * (Application ID เป็นรหัสสาธารณะสำหรับสร้างลิงก์ OAuth2 Invite ไม่เปิดเผยความลับใดๆ)
 */
export async function GET() {
  const appId = process.env.DISCORD_APPLICATION_ID?.trim() || null;
  return Response.json({
    ok: true,
    applicationId: appId && /^\d{16,22}$/.test(appId) ? appId : null,
    configured: {
      hasApplicationId: Boolean(appId),
      hasPublicKey: Boolean(process.env.DISCORD_PUBLIC_KEY?.trim()),
      hasToken: Boolean(process.env.DISCORD_TOKEN?.trim()),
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

  const result = await processInteraction(payload, { isSimulation: true });
  if (!result) {
    return Response.json({ error: 'Unsupported simulated interaction' }, { status: 400 });
  }

  return Response.json(result, { status: 200 });
}

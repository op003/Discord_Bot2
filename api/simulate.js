import { processInteraction } from '../lib/bot.js';
import { COMMANDS } from '../lib/commands.js';
import { detectActiveAiProvider, AI_PERSONAS } from '../lib/ai-agent.js';

/**
 * GET /api/simulate
 * ส่งรายการคำสั่ง สถานะการตั้งค่า และสถานะสมองกล AI ให้หน้าเว็บ Dashboard / Simulator
 * (ไม่เปิดเผยค่าความลับหรือ API Key ใดๆ ออกสู่สาธารณะ)
 */
export async function GET() {
  const appId = process.env.DISCORD_APPLICATION_ID?.trim() || null;
  const ai = detectActiveAiProvider();

  return Response.json({
    ok: true,
    applicationId: appId && /^\d{16,22}$/.test(appId) ? appId : null,
    configured: {
      hasApplicationId: Boolean(appId),
      hasPublicKey: Boolean(process.env.DISCORD_PUBLIC_KEY?.trim()),
      hasToken: Boolean(process.env.DISCORD_TOKEN?.trim()),
    },
    ai: {
      providerId: ai.id,
      providerLabel: ai.label,
      model: ai.model,
      isFreeFallback: ai.isFreeFallback,
      personas: Object.values(AI_PERSONAS).map(({ key, name, shortLabel }) => ({
        key,
        name,
        shortLabel,
      })),
    },
    commands: COMMANDS,
  });
}

/**
 * POST /api/simulate
 * จำลองการทำงานของคำสั่ง ปุ่มกด Modal และ AI Agent บนหน้าเว็บ
 */
export async function POST(request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const aiConfig =
    payload?._aiConfig && typeof payload._aiConfig === 'object' ? payload._aiConfig : null;

  const result = await processInteraction(payload, {
    isSimulation: true,
    aiConfig,
  });

  if (!result) {
    return Response.json({ error: 'Unsupported simulated interaction' }, { status: 400 });
  }

  return Response.json(result, { status: 200 });
}

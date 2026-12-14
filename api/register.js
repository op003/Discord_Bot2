import { COMMANDS } from '../lib/commands.js';

const DISCORD_API = 'https://discord.com/api/v10';

/**
 * POST /api/register
 * ลงทะเบียน Slash Commands ทั้งหมดกับ Discord API โดยใช้ตัวแปรแวดล้อมฝั่งเซิร์ฟเวอร์
 * ไม่มีการส่งหรือเปิดเผย DISCORD_TOKEN ออกไปยังฝั่งเบราว์เซอร์
 */
export async function POST(request) {
  const appId = process.env.DISCORD_APPLICATION_ID?.trim();
  const token = process.env.DISCORD_TOKEN?.trim();

  if (!appId || !token) {
    return Response.json(
      {
        ok: false,
        error:
          'ยังไม่ได้ตั้งค่า DISCORD_APPLICATION_ID หรือ DISCORD_TOKEN ใน Environment Variables บน Vercel (หรือยังไม่ได้ Redeploy)',
      },
      { status: 400 }
    );
  }

  if (!/^\d{16,22}$/.test(appId)) {
    return Response.json(
      {
        ok: false,
        error: 'รูปแบบ DISCORD_APPLICATION_ID ไม่ถูกต้อง (ต้องเป็นตัวเลข Application ID จากหน้า General Information)',
      },
      { status: 400 }
    );
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const rawGuildId = String(body?.guildId || process.env.DISCORD_GUILD_ID || '').trim();
  if (rawGuildId && !/^\d{16,22}$/.test(rawGuildId)) {
    return Response.json(
      {
        ok: false,
        error: 'Server ID (Guild ID) ต้องเป็นตัวเลข 17–20 หลัก (หรือเว้นว่างไว้เพื่อลงทะเบียนแบบ Global)',
      },
      { status: 400 }
    );
  }

  const endpoint = rawGuildId
    ? `${DISCORD_API}/applications/${appId}/guilds/${rawGuildId}/commands`
    : `${DISCORD_API}/applications/${appId}/commands`;

  try {
    const response = await fetch(endpoint, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bot ${token}`,
      },
      body: JSON.stringify(COMMANDS),
    });

    if (!response.ok) {
      let detail = '';
      try {
        const errJson = await response.json();
        detail = errJson.message || JSON.stringify(errJson);
      } catch {
        detail = await response.text();
      }

      const hint =
        response.status === 401
          ? ' (ตรวจสอบค่า DISCORD_TOKEN ใน Vercel ว่าคัดลอกจากเมนู Bot -> Reset Token ถูกต้องและไม่มีช่องว่างเกิน)'
          : response.status === 403
            ? ' (บอทยังไม่ได้อยู่ในเซิร์ฟเวอร์นี้ หรือยังไม่ได้เลือก Scope applications.commands ตอนเชิญบอท)'
            : '';

      return Response.json(
        {
          ok: false,
          error: `Discord API ปฏิเสธคำขอ (HTTP ${response.status}): ${detail}${hint}`,
        },
        { status: response.status }
      );
    }

    const registered = await response.json();
    return Response.json({
      ok: true,
      scope: rawGuildId ? 'guild' : 'global',
      guildId: rawGuildId || null,
      count: registered.length,
      commands: registered.map((c) => c.name),
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: `เชื่อมต่อ Discord API ไม่สำเร็จ: ${err.message}`,
      },
      { status: 502 }
    );
  }
}

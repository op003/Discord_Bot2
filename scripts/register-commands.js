/**
 * สคริปต์ลงทะเบียน Slash Commands กับ Discord API v10
 * วิธีใช้:
 *   1. คัดลอก .env.example เป็น .env แล้วใส่ค่า DISCORD_APPLICATION_ID และ DISCORD_TOKEN
 *   2. (แนะนำตอนทดสอบ) ใส่ DISCORD_GUILD_ID เพื่อให้คำสั่งขึ้นในเซิร์ฟเวอร์ทันที
 *   3. รันคำสั่ง: npm run register
 */

import 'dotenv/config';
import { COMMANDS } from '../lib/commands.js';

const DISCORD_API = 'https://discord.com/api/v10';

async function register() {
  const appId = process.env.DISCORD_APPLICATION_ID?.trim();
  const token = process.env.DISCORD_TOKEN?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();

  if (!appId || !token) {
    console.error('❌ ขาดค่า DISCORD_APPLICATION_ID หรือ DISCORD_TOKEN ในไฟล์ .env');
    console.error('   วิธีแก้: รัน cp .env.example .env แล้วใส่ค่าจาก Discord Developer Portal');
    process.exit(1);
  }

  const isGuildScope = Boolean(guildId);
  const endpoint = isGuildScope
    ? `${DISCORD_API}/applications/${appId}/guilds/${guildId}/commands`
    : `${DISCORD_API}/applications/${appId}/commands`;

  console.log('📝 กำลังลงทะเบียน Slash Commands...');
  console.log(`   • Application ID : ${appId}`);
  console.log(
    `   • โหมดลงทะเบียน  : ${
      isGuildScope
        ? `เฉพาะเซิร์ฟเวอร์ (${guildId}) — คำสั่งขึ้นทันที!`
        : 'Global (ใช้ได้ทุกเซิร์ฟเวอร์ — อาจใช้เวลาอัปเดต 1-2 นาที)'
    }`
  );

  const response = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bot ${token}`,
    },
    body: JSON.stringify(COMMANDS),
  });

  if (!response.ok) {
    const text = await response.text();
    console.error(`❌ ลงทะเบียนไม่สำเร็จ (HTTP ${response.status}): ${text}`);
    process.exit(1);
  }

  const data = await response.json();
  console.log(`\n✅ ลงทะเบียนสำเร็จทั้งหมด ${data.length} คำสั่ง!`);
  data.forEach((cmd) => console.log(`   • /${cmd.name} — ${cmd.description}`));
  console.log('\n🎉 เสร็จเรียบร้อย! เปิด Discord แล้วพิมพ์ / เพื่อใช้งานได้เลย');
}

register().catch((err) => {
  console.error('❌ เกิดข้อผิดพลาด:', err.message);
  process.exit(1);
});

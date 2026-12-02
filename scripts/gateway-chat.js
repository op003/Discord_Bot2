import 'dotenv/config';
import { generateAiChatPayload } from '../lib/ai-agent.js';

/**
 * (ตัวเลือกเสริม) Discord Gateway Plain-Text Chat Bridge (Node 22+ Native WebSocket)
 * เมื่อรันคำสั่ง `npm run chat-bridge` ทิ้งไว้ (และเปิด Message Content Intent ในหน้า Bot ของ Discord Portal)
 * บอทจะตอบข้อความธรรมดาในห้องที่ชื่อมีคำว่า "คุยกับ-ai", "ai-chat", "เนโกะ" หรือเมื่อมีคนแท็ก @บอท โดยไม่ต้องกดปุ่มใดๆ!
 * (หมายเหตุ: คำสั่ง Slash Commands ทั้ง 35 คำสั่ง และปุ่มกดใน #╭・🤖・คุยกับ-ai ทำงานบน Vercel 24 ชม. อยู่แล้วโดยไม่ต้องรันสคริปต์นี้)
 */

const TOKEN = process.env.DISCORD_TOKEN?.trim();
if (!TOKEN) {
  console.error('❌ กรุณาตั้งค่า DISCORD_TOKEN ในไฟล์ .env ก่อนรัน chat-bridge นะคะ');
  process.exit(1);
}

const channelNameCache = new Map();
let botUserId = null;
let heartbeatTimer = null;
let lastSeq = null;

async function getChannelName(channelId) {
  if (channelNameCache.has(channelId)) return channelNameCache.get(channelId);
  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}`, {
      headers: { Authorization: `Bot ${TOKEN}` },
    });
    if (res.ok) {
      const data = await res.json();
      const name = (data.name || '').toLowerCase();
      channelNameCache.set(channelId, name);
      return name;
    }
  } catch {
    // ignore
  }
  return '';
}

function connectGateway() {
  const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');

  ws.addEventListener('message', async (event) => {
    const payload = JSON.parse(String(event.data));
    const { op, t, s, d } = payload;
    if (s !== null && s !== undefined) lastSeq = s;

    // Hello -> Start Heartbeat + Identify
    if (op === 10) {
      const interval = d.heartbeat_interval;
      clearInterval(heartbeatTimer);
      heartbeatTimer = setInterval(() => {
        ws.send(JSON.stringify({ op: 1, d: lastSeq }));
      }, interval);

      // Intents: GUILDS (1) | GUILD_MESSAGES (512) | DIRECT_MESSAGES (4096) | MESSAGE_CONTENT (32768) = 37377
      ws.send(
        JSON.stringify({
          op: 2,
          d: {
            token: TOKEN,
            intents: 37377,
            properties: { os: 'linux', browser: 'astrbot-bridge', device: 'astrbot-bridge' },
          },
        })
      );
    }

    if (t === 'READY') {
      botUserId = d.user?.id;
      console.log(`🤖 Gateway Chat Bridge ออนไลน์แล้วในชื่อ ${d.user?.username}! (พิมพ์คุยสดในห้อง #คุยกับ-ai ได้เลย)`);
    }

    if (t === 'MESSAGE_CREATE' && d && !d.author?.bot && d.content?.trim()) {
      const channelName = await getChannelName(d.channel_id);
      const isAiRoom = /(คุยกับ-ai|ai-chat|astrbot|เนโกะ|แชท-ai|แชท\s*ai|มาฮิ)/i.test(channelName);
      const isMentioned = botUserId && d.content.includes(`<@${botUserId}>`);
      const isDm = !d.guild_id;

      if (!isAiRoom && !isMentioned && !isDm) return;

      const cleanText = d.content.replace(new RegExp(`<@!?${botUserId}>`, 'g'), '').trim();
      if (!cleanText) return;

      // แสดงสถานะ กำลังพิมพ์...
      fetch(`https://discord.com/api/v10/channels/${d.channel_id}/typing`, {
        method: 'POST',
        headers: { Authorization: `Bot ${TOKEN}` },
      }).catch(() => {});

      const personaKey = channelName.includes('เนโกะ') ? 'neko' : undefined;
      const replyPayload = await generateAiChatPayload({
        prompt: cleanText,
        personaKey,
        userId: d.author.id,
        channelId: d.channel_id,
        invokerName: d.member?.nick || d.author.global_name || d.author.username,
      });

      await fetch(`https://discord.com/api/v10/channels/${d.channel_id}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bot ${TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: replyPayload.content,
          message_reference: { message_id: d.id },
          allowed_mentions: { parse: [], replied_user: false },
        }),
      });
    }
  });

  ws.addEventListener('close', (ev) => {
    clearInterval(heartbeatTimer);
    if (ev.code === 4014) {
      console.error(
        '❌ กรุณาเปิดสวิตช์ "MESSAGE CONTENT INTENT" ในหน้า Bot ของ Discord Developer Portal ก่อนนะคะ!'
      );
      process.exit(1);
    }
    console.log(`🔄 Gateway ตัดการเชื่อมต่อ (${ev.code}) กำลังเชื่อมต่อใหม่ใน 5 วินาที...`);
    setTimeout(connectGateway, 5000);
  });
}

connectGateway();

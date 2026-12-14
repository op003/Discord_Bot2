import {
  InteractionResponseType,
  InteractionResponseFlags,
} from 'discord-interactions';
import { hasAnyPermission, buildRulesPayload } from './moderation.js';
import { buildGachaPayload } from './games.js';
import { AI_PERSONAS } from './ai-agent.js';

const PERM_MANAGE_CHANNELS = 1n << 4n;
const PERM_MANAGE_ROLES = 1n << 28n;

/**
 * เรียก Discord REST API v10 พร้อมรองรับ Rate Limit 429 เบื้องต้น
 */
async function discordApiRequest(path, { method = 'GET', body = null, token, timeoutMs = 6000 }) {
  const url = `https://discord.com/api/v10${path}`;
  const headers = {
    Authorization: `Bot ${token}`,
  };
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  const doFetch = () =>
    fetch(url, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });

  let res = await doFetch();
  if (res.status === 429) {
    const retryData = await res.json().catch(() => ({}));
    const waitMs = Math.min(Number(retryData.retry_after || 1) * 1000 + 150, 3500);
    await new Promise((r) => setTimeout(r, waitMs));
    res = await doFetch();
  }

  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function buildMissingBotPermHelp(neededText = 'Manage Channels (จัดการช่อง)') {
  return [
    `⚠️ **หนูยังไม่ได้รับสิทธิ์ \`${neededText}\` ในเซิร์ฟเวอร์นี้ค่ะ!**`,
    '',
    '🔧 **วิธีเปิดสิทธิ์ให้บอทตกแต่งเซิร์ฟเวอร์ (ใช้เวลา 5 วินาทีค่ะ):**',
    '1. ใน Discord กดที่ชื่อเซิร์ฟเวอร์มุมซ้ายบน → **Server Settings (ตั้งค่าเซิร์ฟเวอร์)** → **Roles (บทบาท)**',
    '2. คลิกที่ยศของบอท แล้วเปิดสวิตช์ **Administrator (ผู้ดูแลระบบ)** หรือเปิดทั้ง **Manage Channels (จัดการช่อง)** และ **Manage Roles (จัดการบทบาท)**',
    '3. กด Save Changes แล้วลองพิมพ์คำสั่งนี้อีกครั้งได้เลยนะคะ! ✨',
  ].join('\n');
}

/**
 * สร้างการ์ดแผงควบคุม "ห้องแชทคุยกับบอทโดยเฉพาะ" (AI Chat Lounge Console)
 * สมาชิกกดปุ่มแล้วพิมพ์คุยกับ AI ได้ทันทีโดยไม่ต้องพิมพ์ /ai!
 */
export function buildAiChatConsolePayload(defaultPersonaKey = 'astr') {
  const persona = AI_PERSONAS[defaultPersonaKey] || AI_PERSONAS.astr;

  return {
    embeds: [
      {
        title: '💬 ห้องแชทพูดคุยกับผู้ช่วย AI ประจำเซิร์ฟเวอร์ค่ะ!',
        description: [
          '✨ **สวัสดีค่ะ! มานั่งคุยเล่น ปรึกษา หรือถามอะไรหนูได้ทุกเรื่องเลยนะคะ**',
          'เริ่มคุยได้ง่ายๆ **2 วิธีค่ะ**:',
          '',
          '1️⃣ **กดปุ่มด้านล่างแล้วพิมพ์ข้อความได้เลย** *(เด้งช่องแชททันที ไม่ต้องพิมพ์คำสั่ง `/` ค่ะ!)*',
          '2️⃣ **หรือกด `🧵 เปิดเธรดคุยส่วนตัว`** เพื่อสร้างห้องแชทแยกสำหรับคุยกันยาวๆ แบบเป็นสัดส่วนค่ะ',
          '',
          '💡 *คุยเล่นแก้เหงา ปรึกษาปัญหา เช็คอากาศสด ราคาคริปโต คำนวณเลข เขียนโค้ด หรือแปลภาษาก็ได้หมดเลยนะคะ!*',
        ].join('\n'),
        color: persona.color,
        fields: [
          {
            name: '🎭 เลือกโหมดสาวๆ หรือเล่น RPG กับ AI ได้เลยค่ะ',
            value:
              '• **✨ ผู้ช่วยสาวใจดี** & **🎀 คิราระเมดจัง** — อบอุ่น ช่างเอาใจ ดูแลนายท่าน\n• **🐾 เนโกะจัง** & **🔥 เพื่อนสาวปากแซ่บ** — ขี้อ้อน (~เมี๊ยว) หรือกวนๆ ฮาๆ\n• **🎨 ปั้นนิสัยเอง** & **🗡️ เนื้อเรื่อง RPG** — ตั้งคาแรกเตอร์เองหรือตะลุยเนื้อเรื่องสด!',
            inline: false,
          },
        ],
        timestamp: new Date().toISOString(),
        footer: { text: 'AI Chat Lounge (AstrBot × Kirara AI) • กดปุ่มด้านล่างเพื่อเริ่มคุยได้เลยนะคะ 💕' },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 1,
            label: '💬 พิมพ์คุยกันเลยค่ะ!',
            custom_id: 'aichat:talk:astr',
          },
          {
            type: 2,
            style: 3,
            label: '🎀 คุยกับเมดคิราระ',
            custom_id: 'aichat:talk:maid',
          },
          {
            type: 2,
            style: 3,
            label: '🐾 เนโกะจัง (~เมี๊ยว)',
            custom_id: 'aichat:talk:neko',
          },
          {
            type: 2,
            style: 2,
            label: '🔥 เพื่อนสาวปากแซ่บ',
            custom_id: 'aichat:talk:roast',
          },
        ],
      },
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 1,
            label: '🎨 ปั้นตัวละครเอง',
            custom_id: 'kirara:persona_modal_open',
          },
          {
            type: 2,
            style: 2,
            label: '💕 ค่าความสนิท',
            custom_id: 'kirara:affection:view',
          },
          {
            type: 2,
            style: 2,
            label: '🗡️ เล่น RPG กับ AI',
            custom_id: 'kirara:rpg_start:isekai',
          },
          {
            type: 2,
            style: 1,
            label: '🧵 เปิดเธรดคุยส่วนตัว',
            custom_id: 'aichat:thread',
          },
        ],
      },
    ],
  };
}

/**
 * เปิดหน้าต่างแชทด่วน (Modal) เมื่อกดปุ่มในห้องคุยกับบอท
 */
export function buildQuickAiTalkModal(personaKey = 'astr') {
  const persona = AI_PERSONAS[personaKey] || AI_PERSONAS.astr;
  return {
    type: 9, // MODAL
    data: {
      custom_id: `ai:followup_submit:${persona.key}`,
      title: `💬 คุยกับ ${persona.shortLabel}`,
      components: [
        {
          type: 1,
          components: [
            {
              type: 4,
              custom_id: 'followup_prompt',
              label: 'พิมพ์ข้อความที่อยากคุยได้เลยค่ะ',
              style: 2,
              min_length: 1,
              max_length: 1000,
              placeholder: 'เช่น วันนี้เหนื่อยจังเลย เล่าเรื่องตลกให้ฟังหน่อยสิ / แนะนำเกมสนุกๆ หน่อย...',
              required: true,
            },
          ],
        },
      ],
    },
  };
}

/**
 * สร้าง Thread แชทส่วนตัวให้สมาชิกคุยกับ AI แบบเป็นสัดส่วน (`aichat:thread`)
 */
export async function handleCreateAiChatThread(interaction, invokerName, isSimulation = false) {
  const userId = interaction.member?.user?.id || interaction.user?.id || '0';
  const channelId = interaction.channel_id;
  const botToken = process.env.DISCORD_TOKEN?.trim();

  if (isSimulation || !botToken || !channelId) {
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `สวัสดีค่ะ **@${invokerName}** 😊 *(โหมดจำลอง)* บน Discord จริงหนูจะเปิดเธรดส่วนตัวชื่อ \`💬 แชท AI • ${invokerName}\` ให้คุยกันแบบยาวๆ ได้เลยค่ะ กดปุ่มด้านล่างเพื่อพิมพ์คุยได้เลยนะคะ!`,
        components: [
          {
            type: 1,
            components: [
              { type: 2, style: 1, label: '💬 พิมพ์คุยกันเลยค่ะ!', custom_id: 'aichat:talk:astr' },
              { type: 2, style: 3, label: '🐾 เรียกเนโกะจังมาคุย', custom_id: 'aichat:talk:neko' },
            ],
          },
        ],
      },
    };
  }

  const threadRes = await discordApiRequest(`/channels/${channelId}/threads`, {
    method: 'POST',
    token: botToken,
    body: {
      name: `💬 แชท AI • ${invokerName}`.slice(0, 90),
      type: 11, // PUBLIC_THREAD (รองรับทุกเซิร์ฟเวอร์ฟรีโดยไม่ต้อง Boost!)
      auto_archive_duration: 1440,
    },
  });

  if (!threadRes.ok || !threadRes.data?.id) {
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content:
          '⚠️ ไม่สามารถเปิด Thread ในช่องนี้ได้ค่ะ (กรุณาเช็คสิทธิ์ `Create Public Threads` ของบอทนะคะ) แต่คุณยังกดปุ่ม **💬 พิมพ์คุยกันเลยค่ะ!** เพื่อคุยในห้องนี้ได้ทันทีเลยค่ะ!',
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }

  const threadId = threadRes.data.id;
  await discordApiRequest(`/channels/${threadId}/messages`, {
    method: 'POST',
    token: botToken,
    body: {
      content: `สวัสดีค่ะ <@${userId}> 😊 นี่คือห้องแชทส่วนตัวของเราค่ะ มีอะไรอยากคุยหรือให้ช่วย กดปุ่มด้านล่างพิมพ์บอกหนูได้เรื่อยๆ เลยนะคะ! ✨`,
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 1,
              label: '💬 พิมพ์คุยต่อ',
              custom_id: 'aichat:talk:astr',
            },
            {
              type: 2,
              style: 3,
              label: '🐾 โหมดเนโกะจัง',
              custom_id: 'aichat:talk:neko',
            },
            {
              type: 2,
              style: 2,
              label: '🔥 โหมดเพื่อนปากแซ่บ',
              custom_id: 'aichat:talk:roast',
            },
          ],
        },
      ],
    },
  });

  return {
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      content: `✅ เปิดห้องแชทส่วนตัวให้เรียบร้อยแล้วค่ะ! กดเข้าไปคุยกันได้ที่ 👉 <#${threadId}> เลยนะคะ 💕`,
      flags: InteractionResponseFlags.EPHEMERAL,
    },
  };
}

/**
 * `/setup_aichat` — สร้างช่องแชท `#╭・🤖・คุยกับ-ai` ใหม่ในเซิร์ฟเวอร์ หรือวางแผงแชทในห้องปัจจุบัน
 */
export async function executeSetupAiChat(interaction, options = {}) {
  const { isSimulation = false } = options;
  const data = interaction.data;
  const mode = data?.options?.find((o) => o.name === 'mode')?.value || 'create_new';
  const customName = data?.options?.find((o) => o.name === 'channel_name')?.value?.trim();
  const personaKey = data?.options?.find((o) => o.name === 'persona')?.value || 'astr';

  // กรณีวางแผงคุยกับบอทลงในห้องปัจจุบันทันที (ไม่ต้องใช้สิทธิ์สร้างห้องใหม่)
  if (mode === 'current_channel') {
    return buildAiChatConsolePayload(personaKey);
  }

  if (!hasAnyPermission(interaction, [PERM_MANAGE_CHANNELS], isSimulation)) {
    return {
      content: '⛔ คำสั่งสร้างห้องใหม่ใช้ได้เฉพาะแอดมินหรือผู้มีสิทธิ์ `Manage Channels` เท่านั้นนะคะ',
      flags: InteractionResponseFlags.EPHEMERAL,
    };
  }

  const channelName = (customName || '╭・🤖・คุยกับ-ai').replace(/\s+/g, '-').slice(0, 90);
  const guildId = interaction.guild_id;
  const botToken = process.env.DISCORD_TOKEN?.trim();

  if (isSimulation || !botToken || !guildId) {
    const preview = buildAiChatConsolePayload(personaKey);
    preview.content = `✅ *(โหมดจำลอง)* สร้างช่องแชทใหม่ **#${channelName}** และวางแผงคุยกับบอทด้านล่างนี้เรียบร้อยแล้วค่ะ!`;
    return preview;
  }

  const createRes = await discordApiRequest(`/guilds/${guildId}/channels`, {
    method: 'POST',
    token: botToken,
    body: {
      name: channelName,
      type: 0, // GUILD_TEXT
      topic: '💬 ห้องพูดคุย ถาม-ตอบ และเล่นกับผู้ช่วยสาว AI ประจำเซิร์ฟเวอร์ค่ะ! กดปุ่มในการ์ดปักหมุดหรือพิมพ์ /ai ได้เลยนะคะ',
    },
  });

  if (!createRes.ok || !createRes.data?.id) {
    if (createRes.status === 403) {
      return {
        content: buildMissingBotPermHelp('Manage Channels (จัดการช่อง)'),
      };
    }
    return {
      content: `❌ สร้างช่องแชทไม่สำเร็จค่ะ (HTTP ${createRes.status}) กรุณาลองเลือกโหมด \`วางแผงคุยกับ AI ในห้องปัจจุบัน\` แทนชั่วคราวนะคะ`,
    };
  }

  const newChannelId = createRes.data.id;
  const consolePayload = buildAiChatConsolePayload(personaKey);
  const postRes = await discordApiRequest(`/channels/${newChannelId}/messages`, {
    method: 'POST',
    token: botToken,
    body: consolePayload,
  });

  // ปักหมุดข้อความแผงคุยกับ AI ไว้บนสุดของห้องให้อัตโนมัติ (ถ้ามีสิทธิ์)
  if (postRes.ok && postRes.data?.id) {
    await discordApiRequest(`/channels/${newChannelId}/pins/${postRes.data.id}`, {
      method: 'PUT',
      token: botToken,
    }).catch(() => {});
  }

  return {
    embeds: [
      {
        title: '🎉 สร้างห้องแชทคุยกับหนูสำเร็จแล้วค่ะ!',
        description: [
          `หนูได้สร้างห้อง <#${newChannelId}> พร้อมติดตั้ง **แผงปุ่มคุยกับ AI (5 บุคลิก + เปิดเธรดส่วนตัว)** และปักหมุดไว้ให้เรียบร้อยแล้วค่ะ!`,
          '',
          `👉 กดเข้าไปประเดิมคุยกันได้ที่ <#${newChannelId}> เลยนะคะ! 💕`,
        ].join('\n'),
        color: 0x57f287,
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

/**
 * แม่แบบโครงสร้างเซิร์ฟเวอร์สวยๆ สำหรับ `/setup_server`
 */
const SERVER_TEMPLATES = {
  gaming: {
    label: '🎮 Gaming & Community',
    color: 0x5865f2,
    categories: [
      {
        name: '╭── ✨ โซนต้อนรับ & ข้อมูล ──╮',
        channels: [
          { name: '╭・📜・กฎเซิร์ฟเวอร์', type: 0, starter: 'rules', topic: '📜 กฎระเบียบการอยู่ร่วมกันในเซิร์ฟเวอร์' },
          { name: '╰・📢・ประกาศข่าวสาร', type: 0, starter: 'welcome', topic: '📢 อัปเดตข่าวสารและกิจกรรมสำคัญ' },
        ],
      },
      {
        name: '╭── 💬 โซนพูดคุย & บอท AI ──╮',
        channels: [
          { name: '╭・💬・พูดคุยทั่วไป', type: 0, topic: '💬 พูดคุยสัพเพเหระ เม้ามอยประจำวัน' },
          { name: '┃・🤖・คุยกับ-ai', type: 0, starter: 'aichat', topic: '🤖 กดปุ่มคุยกับผู้ช่วย AI ประจำเซิร์ฟเวอร์!' },
          { name: '╰・🎰・ตู้กาชา-มินิเกม', type: 0, starter: 'gacha', topic: '🎰 สุ่มกาชา /gacha เป่ายิ้งฉุบ /rps ทายคำถาม /quiz' },
        ],
      },
      {
        name: '╭── 🎧 ห้องเสียงปาร์ตี้ ──╮',
        channels: [
          { name: '🔊・นั่งชิลล์หน้าไมค์', type: 2 },
          { name: '🎮・ตี้ลงแรงค์ #1', type: 2 },
        ],
      },
    ],
  },
  cafe: {
    label: '🌸 Aesthetic Pastel Cafe',
    color: 0xff9ecd,
    categories: [
      {
        name: '╭── 🌸 โซนหน้าร้านคาเฟ่ ──╮',
        channels: [
          { name: '╭・🎀・กฎประจำคาเฟ่', type: 0, starter: 'rules', topic: '🎀 กติกาน่ารักๆ ประจำคาเฟ่ของเรา' },
          { name: '╰・💌・บอร์ดข่าวสาร', type: 0, starter: 'welcome', topic: '💌 เมนูใหม่และประกาศจากเจ้าของร้าน' },
        ],
      },
      {
        name: '╭── ☕ โต๊ะนั่งคุย & เนโกะ AI ──╮',
        channels: [
          { name: '╭・☕・จิบกาแฟพูดคุย', type: 0, topic: '☕ นั่งชิลล์พูดคุย แชร์เพลง แชร์ของอร่อย' },
          { name: '┃・🐾・คุยกับเนโกะ-ai', type: 0, starter: 'aichat_neko', topic: '🐾 คุยเล่นกับน้องเนโกะจัง AI ประจำคาเฟ่ ~เมี๊ยว!' },
          { name: '╰・🎨・อวดรูป-เสกภาพai', type: 0, topic: '🎨 โชว์ผลงานวาดรูป หรือใช้ /imagine เสกภาพสวยๆ' },
        ],
      },
      {
        name: '╭── 🎵 มุมฟังเพลง & พูดคุย ──╮',
        channels: [
          { name: '🍵・โต๊ะริมหน้าต่าง', type: 2 },
          { name: '🌙・มุมฟังเพลงดึกๆ', type: 2 },
        ],
      },
    ],
  },
  aistudio: {
    label: '🤖 AI & Creator Studio',
    color: 0x7c4dff,
    categories: [
      {
        name: '╭── 📌 INFORMATION ──╮',
        channels: [
          { name: '╭・📜・server-rules', type: 0, starter: 'rules', topic: '📜 กฎการใช้งานคอมมูนิตี้' },
          { name: '╰・🚀・announcements', type: 0, starter: 'welcome', topic: '🚀 ข่าวอัปเดตเทคโนโลยีและเซิร์ฟเวอร์' },
        ],
      },
      {
        name: '╭── 🧠 AI AGENT & LABS ──╮',
        channels: [
          { name: '╭・🤖・astrbot-ai-chat', type: 0, starter: 'aichat', topic: '🧠 ห้องสนทนากับ AI Agent 5 บุคลิก' },
          { name: '┃・🎨・ai-art-showcase', type: 0, topic: '🎨 สร้างภาพศิลปะด้วยคำสั่ง /imagine' },
          { name: '╰・💻・coding-help', type: 0, topic: '💻 ปรึกษาโค้ดและใช้คำสั่ง /code' },
        ],
      },
      {
        name: '╭── 🎙️ CO-WORKING VOICE ──╮',
        channels: [
          { name: '💡・Brainstorm Room', type: 2 },
          { name: '🎧・Deep Focus Coding', type: 2 },
        ],
      },
    ],
  },
  study: {
    label: '📚 Study & Chill Lounge',
    color: 0x2ecc71,
    categories: [
      {
        name: '╭── 📋 ป้ายประชาสัมพันธ์ ──╮',
        channels: [
          { name: '╭・📜・ข้อตกลงห้องเรียน', type: 0, starter: 'rules', topic: '📜 กติกาการอยู่ร่วมกันอย่างสร้างสรรค์' },
          { name: '╰・📣・แจ้งข่าวสำคัญ', type: 0, starter: 'welcome', topic: '📣 ข่าวสารและตารางกิจกรรม' },
        ],
      },
      {
        name: '╭── 📖 โซนติวหนังสือ & เซนเซย์ AI ──╮',
        channels: [
          { name: '╭・💬・พักเบรกพูดคุย', type: 0, topic: '💬 พูดคุยผ่อนคลายหลังอ่านหนังสือ' },
          { name: '┃・🎓・ถามการบ้าน-เซนเซย์ai', type: 0, starter: 'aichat_sensei', topic: '🎓 ไม่เข้าใจบทเรียนไหน กดถามอาจารย์เซนเซย์ AI ได้เลย!' },
          { name: '╰・🧠・ทายคำถามวัดกึ๋น', type: 0, topic: '🧠 เล่น /quiz ทบทวนความรู้รอบตัวสนุกๆ' },
        ],
      },
      {
        name: '╭── 🎧 ห้องอ่านหนังสือเงียบ ──╮',
        channels: [
          { name: '📖・Study With Me (เปิดกล้อง/ปิดไมค์)', type: 2 },
          { name: '🗣️・ห้องติวกลุ่ม', type: 2 },
        ],
      },
    ],
  },
};

/**
 * `/setup_server` — เนรมิตตกแต่งหมวดหมู่ ห้องแชท ห้องเสียง และห้องคุยกับ AI ครบชุดในคลิกเดียว!
 * (ปลอดภัย 100%: สร้างเฉพาะโซนใหม่ ไม่ลบห้องเดิมของเซิร์ฟเวอร์)
 */
export async function executeSetupServer(interaction, invokerName, options = {}) {
  const { isSimulation = false } = options;
  const themeKey = interaction.data?.options?.find((o) => o.name === 'theme')?.value || 'gaming';
  const tpl = SERVER_TEMPLATES[themeKey] || SERVER_TEMPLATES.gaming;

  if (!hasAnyPermission(interaction, [PERM_MANAGE_CHANNELS], isSimulation)) {
    return {
      content: '⛔ คำสั่ง `/setup_server` ใช้ได้เฉพาะแอดมินหรือผู้มีสิทธิ์ `Manage Channels` เท่านั้นนะคะ',
      flags: InteractionResponseFlags.EPHEMERAL,
    };
  }

  const guildId = interaction.guild_id;
  const botToken = process.env.DISCORD_TOKEN?.trim();

  if (isSimulation || !botToken || !guildId) {
    const previewTree = tpl.categories
      .map(
        (cat) =>
          `**${cat.name}**\n` +
          cat.channels.map((ch) => `  └ ${ch.type === 2 ? '🔊' : '#'} \`${ch.name}\``).join('\n')
      )
      .join('\n\n');

    return {
      embeds: [
        {
          title: `✨ [ตัวอย่าง] เนรมิตตกแต่งเซิร์ฟเวอร์ธีม ${tpl.label}`,
          description: `*(โหมดจำลอง)* เมื่อรันบน Discord จริง หนูจะสร้างหมวดหมู่และช่องตกแต่งสวยๆ พร้อมส่งการ์ดต้อนรับและแผงคุยกับ AI ให้ครบตามผังนี้เลยค่ะ:\n\n${previewTree}`,
          color: tpl.color,
          footer: { text: 'ปลอดภัย 100% — ไม่กระทบและไม่ลบห้องเดิมที่มีอยู่แล้วในเซิร์ฟเวอร์ค่ะ' },
        },
      ],
    };
  }

  const createdSummary = [];

  for (const catDef of tpl.categories) {
    const catRes = await discordApiRequest(`/guilds/${guildId}/channels`, {
      method: 'POST',
      token: botToken,
      body: { name: catDef.name, type: 4 },
    });

    if (!catRes.ok) {
      if (catRes.status === 403) {
        return { content: buildMissingBotPermHelp('Manage Channels (จัดการช่อง)') };
      }
      continue;
    }

    const parentId = catRes.data.id;
    const chLines = [];

    for (const chDef of catDef.channels) {
      const chRes = await discordApiRequest(`/guilds/${guildId}/channels`, {
        method: 'POST',
        token: botToken,
        body: {
          name: chDef.name,
          type: chDef.type,
          parent_id: parentId,
          topic: chDef.topic || undefined,
        },
      });

      if (chRes.ok && chRes.data?.id) {
        const chId = chRes.data.id;
        chLines.push(`• <#${chId}>`);

        // ส่งการ์ดเริ่มต้นสวยๆ เข้าไปในห้องที่เพิ่งสร้างเสร็จ!
        if (chDef.starter === 'rules') {
          await discordApiRequest(`/channels/${chId}/messages`, {
            method: 'POST',
            token: botToken,
            body: buildRulesPayload(null, 0, null),
          }).catch(() => {});
        } else if (chDef.starter === 'welcome') {
          await discordApiRequest(`/channels/${chId}/messages`, {
            method: 'POST',
            token: botToken,
            body: buildDecorBannerPayload(
              themeKey === 'cafe' ? 'cafe' : 'galaxy',
              `✨ ยินดีต้อนรับสู่โซน ${tpl.label}!`,
              `ตกแต่งเซิร์ฟเวอร์เรียบร้อยโดย @${invokerName} • ขอให้ทุกคนสนุกกับการพูดคุยในคอมมูนิตี้ของเรานะคะ! 💕`
            ),
          }).catch(() => {});
        } else if (chDef.starter?.startsWith('aichat')) {
          const pKey =
            chDef.starter === 'aichat_neko'
              ? 'neko'
              : chDef.starter === 'aichat_sensei'
                ? 'sensei'
                : 'astr';
          await discordApiRequest(`/channels/${chId}/messages`, {
            method: 'POST',
            token: botToken,
            body: buildAiChatConsolePayload(pKey),
          }).catch(() => {});
        } else if (chDef.starter === 'gacha') {
          await discordApiRequest(`/channels/${chId}/messages`, {
            method: 'POST',
            token: botToken,
            body: buildGachaPayload(invokerName, 10),
          }).catch(() => {});
        }
      }
    }

    createdSummary.push({
      name: catDef.name,
      value: chLines.join('\n') || '*(ไม่มีช่องย่อย)*',
      inline: false,
    });
  }

  return {
    embeds: [
      {
        title: `🎉 เนรมิตตกแต่งเซิร์ฟเวอร์ธีม "${tpl.label}" สำเร็จแล้วค่ะ!`,
        description:
          'หนูได้สร้างหมวดหมู่ ห้องแชทสัญลักษณ์สวยๆ ห้องเสียง พร้อมวาง **การ์ดกฎเซิร์ฟเวอร์** และ **ห้องแชทคุยกับ AI** ไว้ให้ครบทุกจุดแล้วค่ะ! 👇',
        color: tpl.color,
        fields: createdSummary,
        timestamp: new Date().toISOString(),
        footer: { text: `ตกแต่งโดย @${invokerName} • ห้องเดิมทั้งหมดของคุณยังคงปลอดภัยครบ 100% ค่ะ` },
      },
    ],
  };
}

/**
 * `/decorate_channel` — แปลงโฉมชื่อห้องแชทให้มีกรอบสัญลักษณ์สวยๆ + ตั้ง Topic ห้อง
 */
const CHANNEL_FRAMES = {
  dot: (emoji, name) => `${emoji}・${name}`,
  top: (emoji, name) => `╭・${emoji}・${name}`,
  mid: (emoji, name) => `┃・${emoji}・${name}`,
  bot: (emoji, name) => `╰・${emoji}・${name}`,
  jp: (emoji, name) => `〘${emoji}〙${name}`,
  star: (emoji, name) => `✦・${emoji}・${name}`,
};

export async function executeDecorateChannel(interaction, isSimulation = false) {
  if (!hasAnyPermission(interaction, [PERM_MANAGE_CHANNELS], isSimulation)) {
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: '⛔ คำสั่ง `/decorate_channel` ใช้ได้เฉพาะผู้มีสิทธิ์ `Manage Channels` นะคะ',
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }

  const opts = interaction.data?.options || [];
  const getOpt = (n) => opts.find((o) => o.name === n)?.value;

  const rawName = String(getOpt('new_name') || 'พูดคุยทั่วไป').trim().replace(/\s+/g, '-');
  const emoji = String(getOpt('emoji') || '✨').trim();
  const frameKey = getOpt('frame') || 'dot';
  const topic = getOpt('topic')?.trim();
  const targetChannelId = getOpt('channel') || interaction.channel_id;

  const formatter = CHANNEL_FRAMES[frameKey] || CHANNEL_FRAMES.dot;
  const styledName = formatter(emoji, rawName).slice(0, 95);

  const botToken = process.env.DISCORD_TOKEN?.trim();
  if (isSimulation || !botToken || !targetChannelId) {
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        embeds: [
          {
            title: '🎀 ตกแต่งชื่อห้องแชทสำเร็จ!',
            description: `เปลี่ยนโฉมชื่อห้องเป็น: **\`#${styledName}\`**${
              topic ? `\n**หัวข้อห้อง (Topic):** ${topic}` : ''
            }`,
            color: 0xff7eb6,
          },
        ],
      },
    };
  }

  const patchBody = { name: styledName };
  if (topic !== undefined) patchBody.topic = topic.slice(0, 950);

  const res = await discordApiRequest(`/channels/${targetChannelId}`, {
    method: 'PATCH',
    token: botToken,
    body: patchBody,
  });

  if (!res.ok) {
    if (res.status === 403) {
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: buildMissingBotPermHelp('Manage Channels (จัดการช่อง)'),
          flags: InteractionResponseFlags.EPHEMERAL,
        },
      };
    }
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `⚠️ เปลี่ยนชื่อห้องไม่สำเร็จค่ะ (HTTP ${res.status} — หมายเหตุ: Discord จำกัดการเปลี่ยนชื่อห้องเดิมไม่เกิน 2 ครั้งต่อ 10 นาทีนะคะ)`,
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }

  return {
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      embeds: [
        {
          title: '✨ ตกแต่งห้องแชทเรียบร้อยแล้ว!',
          description: `อัปเดตโฉมใหม่ให้ <#${targetChannelId}> เป็น **\`${styledName}\`**${
            topic ? `\n📝 **หัวข้อห้อง:** ${topic}` : ''
          }`,
          color: 0x57f287,
        },
      ],
    },
  };
}

/**
 * `/create_roles` — เสกเซ็ตยศสีสวยๆ 4 ยศรวด + วางปุ่มกดรับยศอัตโนมัติ!
 */
const ROLE_PALETTES = {
  pastel: {
    title: '🌸 เลือกรับยศสีพาสเทลประจำตัวคุณ!',
    embedColor: 0xffb7d5,
    roles: [
      { name: '🌸 Sakura Pink', color: 0xffb7d5 },
      { name: '☁️ Cotton Sky', color: 0xa8d8ff },
      { name: '🍵 Matcha Mint', color: 0xb5ead7 },
      { name: '🍋 Butter Cream', color: 0xfff1a8 },
    ],
  },
  neon: {
    title: '⚡ เลือกรับยศสีไฟนีออน Cyberpunk!',
    embedColor: 0x9b59b6,
    roles: [
      { name: '💜 Cyber Violet', color: 0x9d4edd },
      { name: '🩵 Neon Cyan', color: 0x00f5d4 },
      { name: '🩷 Laser Magenta', color: 0xf72585 },
      { name: '💚 Matrix Lime', color: 0x80ffdb },
    ],
  },
  gaming: {
    title: '🎮 เลือกสายผู้เล่นประจำตัว (Gamer Roles)!',
    embedColor: 0x5865f2,
    roles: [
      { name: '👑 MVP Carry', color: 0xf1c40f },
      { name: '⚔️ Duelist / Attacker', color: 0xe74c3c },
      { name: '🛡️ Vanguard Tank', color: 0x3498db },
      { name: '✨ Healer Support', color: 0x2ecc71 },
    ],
  },
  royal: {
    title: '👑 เลือกรับยศโทนหรูหราประจำเซิร์ฟเวอร์!',
    embedColor: 0xf1c40f,
    roles: [
      { name: '👑 Royal Gold', color: 0xd4af37 },
      { name: '💎 Diamond Star', color: 0xb9f2ff },
      { name: '🌹 Crimson Velvet', color: 0xdc143c },
      { name: '🌙 Midnight Obsidian', color: 0x6c5ce7 },
    ],
  },
};

export async function executeCreateAestheticRoles(interaction, options = {}) {
  const { isSimulation = false } = options;
  const paletteKey = interaction.data?.options?.find((o) => o.name === 'palette')?.value || 'pastel';
  const pack = ROLE_PALETTES[paletteKey] || ROLE_PALETTES.pastel;

  if (!hasAnyPermission(interaction, [PERM_MANAGE_ROLES], isSimulation)) {
    return {
      content: '⛔ คำสั่ง `/create_roles` ใช้ได้เฉพาะแอดมินหรือผู้มีสิทธิ์ `Manage Roles` นะคะ',
      flags: InteractionResponseFlags.EPHEMERAL,
    };
  }

  const guildId = interaction.guild_id;
  const botToken = process.env.DISCORD_TOKEN?.trim();

  if (isSimulation || !botToken || !guildId) {
    return {
      embeds: [
        {
          title: pack.title,
          description: [
            '*(โหมดจำลอง)* สร้างยศสีสวยทั้ง 4 ยศและวางแผงกดรับยศเรียบร้อยแล้ว!',
            '',
            ...pack.roles.map((r) => `• **${r.name}** (\`#${r.color.toString(16).padStart(6, '0')}\`)`),
          ].join('\n'),
          color: pack.embedColor,
        },
      ],
      components: [
        {
          type: 1,
          components: pack.roles.map((r, i) => ({
            type: 2,
            style: i === 0 ? 1 : i === 1 ? 3 : 2,
            label: r.name,
            custom_id: `selfrole:${r.name}`,
          })),
        },
      ],
    };
  }

  const createdRoles = [];
  for (const rDef of pack.roles) {
    const res = await discordApiRequest(`/guilds/${guildId}/roles`, {
      method: 'POST',
      token: botToken,
      body: {
        name: rDef.name,
        color: rDef.color,
        hoist: false,
        mentionable: false,
      },
    });

    if (!res.ok) {
      if (res.status === 403) {
        return { content: buildMissingBotPermHelp('Manage Roles (จัดการบทบาท)') };
      }
      continue;
    }

    if (res.data?.id) {
      createdRoles.push({ id: res.data.id, name: res.data.name });
    }
  }

  if (createdRoles.length === 0) {
    return { content: '⚠️ ไม่สามารถสร้างยศใหม่ได้ค่ะ กรุณาตรวจสอบสิทธิ์ `Manage Roles` ของบอทนะคะ' };
  }

  return {
    embeds: [
      {
        title: pack.title,
        description: [
          '✨ **กดปุ่มด้านล่างเพื่อรับสีชื่อ/ยศที่คุณชอบได้เลยค่ะ!** *(กดซ้ำเพื่อถอดยศออก)*',
          '',
          ...createdRoles.map((r) => `• <@&${r.id}>`),
        ].join('\n'),
        color: pack.embedColor,
        timestamp: new Date().toISOString(),
        footer: {
          text: '💡 แอดมินอย่าลืมลากยศของบอทให้อยู่เหนือยศสีเหล่านี้ใน Server Settings → Roles นะคะ!',
        },
      },
    ],
    components: [
      {
        type: 1,
        components: createdRoles.map((r, i) => ({
          type: 2,
          style: i === 0 ? 1 : i === 1 ? 3 : 2,
          label: r.name.slice(0, 75),
          custom_id: `selfrole:${r.id}`,
        })),
      },
    ],
  };
}

/**
 * `/decor_banner` — ป้ายแบนเนอร์และเส้นคั่นตกแต่งห้องแชทสุดพรีเมียม
 */
const BANNER_THEMES = {
  welcome_pink: {
    color: 0xff9ecd,
    topBorder: '╭────── · · 🎀 · · ──────╮',
    botBorder: '╰────── · · 🌸 · · ──────╯',
    defaultTitle: '🌸 𝐖𝐄𝐋𝐂𝐎𝐌𝐄 𝐓𝐎 𝐎𝐔𝐑 𝐒𝐄𝐑𝐕𝐄𝐑 🌸',
    defaultSub: 'ยินดีต้อนรับสมาชิกทุกคนเข้าสู่พื้นที่แห่งความสุข พูดคุยอย่างสุภาพและให้เกียรติกันน้า~ ✨',
  },
  galaxy: {
    color: 0x7c4dff,
    topBorder: '✦ ─────── ･ ｡ﾟ☆: *.☽ .* :☆ﾟ. ─────── ✦',
    botBorder: '✦ ───────────────────────────── ✦',
    defaultTitle: '🌌 𝐒𝐓𝐀𝐑𝐋𝐈𝐆𝐇𝐓 𝐂𝐎𝐌𝐌𝐔𝐍𝐈𝐓𝐘 🌌',
    defaultSub: 'พื้นที่รวมพลคนชอบเล่นเกม พูดคุย แลกเปลี่ยนไอเดีย และสนุกกับบอท AI ตลอด 24 ชม.!',
  },
  divider: {
    color: 0x5865f2,
    topBorder: '﹒⌗﹒━━━━━━━━━━━━━━━━━━━━━━﹒⌗﹒',
    botBorder: '﹒⌗﹒━━━━━━━━━━━━━━━━━━━━━━﹒⌗﹒',
    defaultTitle: '✨ 𝐈𝐍𝐅𝐎𝐑𝐌𝐀𝐓𝐈𝐎𝐍 & 𝐆𝐔𝐈𝐃𝐄 ✨',
    defaultSub: 'อ่านรายละเอียดด้านล่างเพื่อเริ่มต้นใช้งานห้องนี้ได้เลย!',
  },
  cafe: {
    color: 0xe6b89c,
    topBorder: '╭┈─────── ೄྀ࿐ ˊˎ-',
    botBorder: '╰┈─────── ☕ 🍰 ───────╯',
    defaultTitle: '☕ 𝐂𝐎𝐙𝐘 𝐂𝐀𝐅𝐄 & 𝐋𝐎𝐔𝐍𝐆𝐄 🍰',
    defaultSub: 'รับเครื่องดื่มอุ่นๆ สักแก้ว แล้วมานั่งเม้ามอยกับเพื่อนๆ และน้องบอทกันเถอะ!',
  },
};

export function buildDecorBannerPayload(styleKey = 'welcome_pink', customTitle = null, customSub = null) {
  const b = BANNER_THEMES[styleKey] || BANNER_THEMES.welcome_pink;
  const title = customTitle?.trim() || b.defaultTitle;
  const sub = customSub?.trim() || b.defaultSub;

  return {
    embeds: [
      {
        description: [`\`${b.topBorder}\``, '', `### ${title}`, sub, '', `\`${b.botBorder}\``].join('\n'),
        color: b.color,
      },
    ],
  };
}

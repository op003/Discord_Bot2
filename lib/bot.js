import {
  InteractionType,
  InteractionResponseType,
  InteractionResponseFlags,
} from 'discord-interactions';

import {
  buildGachaPayload,
  buildQuizQuestionPayload,
  buildQuizAnswerPayload,
  buildTeamPayload,
  extractPlayersFromTeamEmbed,
} from './games.js';

import {
  fetchWeatherEmbed,
  fetchCryptoEmbed,
  fetchTranslationEmbed,
  evaluateSafeMath,
} from './utilities.js';

import {
  hasAnyPermission,
  extractModalFields,
  buildRulesPayload,
  buildAnnouncePayload,
  buildRolePanelResponse,
  handleSelfRoleButton,
  buildTicketPanelResponse,
  buildTicketModalResponse,
  handleTicketModalSubmit,
  buildFeedbackModalResponse,
  buildFeedbackCardPayload,
} from './moderation.js';

import {
  setUserPersonaKey,
  resolveActivePersona,
  clearConversationHistory,
  callLlmCompletion,
  generateAiChatPayload,
  buildPersonaSelectorPayload,
  generateSummaryPayload,
  generateCodeHelperPayload,
  buildImaginePayload,
  buildAiFollowupModalResponse,
  buildAiStatusPayload,
} from './ai-agent.js';

import {
  setCustomPersona,
  buildCustomPersonaModal,
  buildAffectionCardPayload,
  performAffectionInteraction,
  buildRpgCustomActionModal,
  runKiraraRpgTurn,
  syncDiscordCommandsLive,
} from './kirara.js';

import {
  executeSetupAiChat,
  executeSetupServer,
  executeDecorateChannel,
  executeCreateAestheticRoles,
  buildDecorBannerPayload,
  buildQuickAiTalkModal,
  handleCreateAiChatThread,
} from './server-decorator.js';

import {
  buildKanopiMusicPlayerPayload,
  buildMusicLinkModal,
  enqueueAndBuildPlayerPayload,
  handleMusicControlButton,
  handleMusicTrackSelect,
  executeSetupMusicRoom,
} from './music.js';

const DISCORD_EPOCH = 1420070400000n;
const NUMBER_EMOJIS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣'];
const PERM_MANAGE_MESSAGES = 1n << 13n;

const EIGHT_BALL_ANSWERS = [
  'ใช่ แน่นอน 100%! ✅',
  'น่าจะใช่นะ ดูทรงดีเลย 🤔',
  'ไม่น่าใช่ พับโครงการก่อน ❌',
  'ดวงยังไม่เปิด ลองถามใหม่ทีหลัง ⏳',
  'เป็นไปได้สูงมาก ลุยเลย! 🔮',
  'อย่าหวังเลยเพื่อน 😅',
  'ฟันธงว่าใช่! 🎉',
  'ไม่มีทางเป็นไปได้ 😬',
  'ตั้งจิตอธิษฐานแล้วถามใหม่อีกครั้ง 🙏',
  'ลูกแก้วบอกว่า... จัดไปอย่าให้เสีย! ✨',
];

const RPS_MOVES = {
  rock: { emoji: '✊', label: 'ค้อน', beats: 'scissors' },
  paper: { emoji: '✋', label: 'กระดาษ', beats: 'rock' },
  scissors: { emoji: '✌️', label: 'กรรไกร', beats: 'paper' },
};

function getOption(data, name) {
  const opt = data?.options?.find((o) => o.name === name);
  return opt?.value;
}

function truncate(str, maxLen) {
  const text = String(str ?? '');
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

function getInvoker(interaction) {
  return interaction.member?.user || interaction.user || { id: '0', username: 'เพื่อน' };
}

function getDisplayName(user, member) {
  return member?.nick || user?.global_name || user?.username || 'เพื่อน';
}

function getAvatarUrl(user) {
  if (!user?.id) return null;
  if (user.avatar) {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=256`;
  }
  try {
    const index = Number((BigInt(user.id) >> 22n) % 6n);
    return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
  } catch {
    return 'https://cdn.discordapp.com/embed/avatars/0.png';
  }
}

function snowflakeToUnixSeconds(id) {
  if (!id || !/^\d{17,20}$/.test(String(id))) return null;
  try {
    const ms = Number((BigInt(id) >> 22n) + DISCORD_EPOCH);
    return Math.floor(ms / 1000);
  } catch {
    return null;
  }
}

function createEmbed({ title, description, color = 0x5865f2, fields, thumbnailUrl, footerText }) {
  const embedObj = {
    title,
    description,
    color,
    timestamp: new Date().toISOString(),
    footer: {
      text: footerText || 'Discord Bot v3.0 • AstrBot AI Edition บน Vercel',
    },
  };
  if (fields?.length) embedObj.fields = fields;
  if (thumbnailUrl) embedObj.thumbnail = { url: thumbnailUrl };
  return embedObj;
}

/**
 * หากเป็นการเรียกจาก Discord จริงที่มี onDeferredFollowup + interaction.token
 * จะตอบ Deferred ทันที (< 5ms) เพื่อไม่ให้ติดกฎ 3 วินาทีของ Discord แล้วส่งคำตอบเต็มตามหลัง
 */
async function respondOrDefer(
  interaction,
  options,
  deferredType,
  asyncPayloadBuilder,
  { ephemeral = false } = {}
) {
  if (typeof options.onDeferredFollowup === 'function' && interaction.token) {
    options.onDeferredFollowup(asyncPayloadBuilder);
    if (ephemeral && deferredType === InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE) {
      return {
        type: deferredType,
        data: { flags: InteractionResponseFlags.EPHEMERAL },
      };
    }
    return { type: deferredType };
  }

  const data = await asyncPayloadBuilder();
  const directType =
    deferredType === InteractionResponseType.DEFERRED_UPDATE_MESSAGE
      ? InteractionResponseType.UPDATE_MESSAGE
      : InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE;

  return { type: directType, data };
}

export function buildPollPayload(question, options, counts, lastVoter = null) {
  const total = counts.reduce((sum, n) => sum + n, 0);
  const fields = options.map((opt, idx) => {
    const count = counts[idx] || 0;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    const filled = total > 0 ? Math.round((count / total) * 10) : 0;
    const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
    return {
      name: `${NUMBER_EMOJIS[idx]} ${truncate(opt, 240)}`,
      value: `\`${bar}\` **${count}** โหวต (${pct}%)`,
      inline: false,
    };
  });

  const footerParts = [`โหวตทั้งหมด ${total} ครั้ง`];
  if (lastVoter) footerParts.push(`ล่าสุดโดย @${lastVoter}`);
  footerParts.push('กดปุ่มด้านล่างเพื่อโหวต!');

  return {
    embeds: [
      createEmbed({
        title: '📊 โพลสำรวจความคิดเห็น',
        description: `**${question}**`,
        color: 0xfee75c,
        fields,
        footerText: footerParts.join(' • '),
      }),
    ],
    components: [
      {
        type: 1,
        components: options.map((opt, idx) => ({
          type: 2,
          style: idx === 0 ? 1 : idx === 1 ? 3 : 2,
          label: `${NUMBER_EMOJIS[idx]} ${truncate(opt, 50)} (${counts[idx] || 0})`,
          custom_id: `poll_vote:${idx}`,
        })),
      },
    ],
  };
}

function buildRpsComponents() {
  return [
    {
      type: 1,
      components: [
        { type: 2, style: 1, label: '✊ ค้อน', custom_id: 'rps:rock' },
        { type: 2, style: 3, label: '✋ กระดาษ', custom_id: 'rps:paper' },
        { type: 2, style: 2, label: '✌️ กรรไกร', custom_id: 'rps:scissors' },
      ],
    },
  ];
}

function buildCoinflipPayload(invokerName, round = 1) {
  const isHeads = Math.random() < 0.5;
  const resultTitle = isHeads ? '🪙 ออกหัว (Heads)!' : '🪙 ออกก้อย (Tails)!';
  const color = isHeads ? 0xf1c40f : 0x3498db;

  return {
    embeds: [
      createEmbed({
        title: resultTitle,
        description: `**@${invokerName}** โยนเหรียญเสี่ยงทาย (ครั้งที่ ${round})\nผลลัพธ์ที่ได้คือ: **${isHeads ? 'หัว 👑' : 'ก้อย 🌟'}**`,
        color,
      }),
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 2,
            label: '🔄 โยนเหรียญอีกครั้ง',
            custom_id: `coinflip:again:${round + 1}`,
          },
        ],
      },
    ],
  };
}

const HELP_SECTIONS = {
  music: {
    name: '🎵 บอทเพลงสไตล์ Kanopi (Spotify & YouTube)',
    value: [
      '`/setup_music` — สร้างหมวดหมู่ + ห้องส่งลิงก์ `#╭・🎵・ขอเพลง` + ห้องเสียง `🔊 『🎧』・ห้องฟังเพลง` อัตโนมัติ!',
      '`/play [query]` — เล่นเพลงหรือเพิ่มคิวจากลิงก์ **Spotify**, **YouTube** หรือพิมพ์ชื่อเพลง',
      '`/music_panel` — เรียกหน้าจอเครื่องเล่นเพลงพร้อมเมนูเลือกคิวและปุ่มวางลิงก์ขอเพลง',
      '💡 **วางลิงก์สดได้เลย:** เมื่อรัน `npm run music-bot` คัดลอกลิงก์ Spotify / YouTube มาวางในห้อง `#ขอเพลง` แล้วบอทจะเข้าห้องเสียงเล่นเพลงให้ทันทีค่ะ!',
    ].join('\n'),
  },
  decor: {
    name: '🏰 ตกแต่งเซิร์ฟเวอร์อัตโนมัติ & ห้องคุยกับบอท (ใหม่ล่าสุด!)',
    value: [
      '`/setup_aichat` — สร้างห้อง `#╭・🤖・คุยกับ-ai` พร้อมแผงปุ่มกดคุยสดทันที (ไม่ต้องพิมพ์ `/`)!',
      '`/setup_server [theme]` — เนรมิตจัดแต่งหมวดหมู่ ห้องแชทสัญลักษณ์สวยๆ ห้องเสียง & ห้อง AI ครบชุด!',
      '`/decorate_channel [new_name] [emoji] [frame]` — เปลี่ยนโฉมชื่อห้องให้มีกรอบสัญลักษณ์สุดคิวท์',
      '`/create_roles [palette]` — เสกเซ็ตยศสีพาสเทล/นีออน/เกมเมอร์ 4 ยศ + วางแผงกดรับยศ',
      '`/decor_banner [style]` — ส่งป้ายแบนเนอร์และเส้นคั่นตกแต่งหัวห้องแชท',
    ].join('\n'),
  },
  ai: {
    name: '🧠 หมวด AI Agent & Kirara AI (ปั้นนิสัยเอง • ความสนิท • RPG)',
    value: [
      '`/ai [prompt] [persona]` — คุยกับ AI Agent (ค้นอากาศ/คริปโต/เลข/ความรู้สด + จำบทสนทนา)',
      '`/persona [style]` — สลับบุคลิกสาว AI (Astr / เมดคิราระ / เนโกะจัง / ปากแซ่บ / ปั้นนิสัยเอง)',
      '`/custom_persona` — ปั้นชื่อ คำเรียก และนิสัยตัวละครสาว AI ของคุณเองได้ตามใจ!',
      '`/affection` — สมุดค่าความสนิทสนม 6 ระดับ + กดลูบหัว / ป้อนขนมเค้กให้น้อง',
      '`/rpg [world]` — ผจญภัยเนื้อเรื่องโต้ตอบกับ AI แบบเลือกช้อยส์ได้สดๆ (ต่างโลก / โรงเรียนเวท / คาเฟ่เมด)',
      '`/summarize` • `/code` • `/imagine` • `/aistatus` — สรุปข้อความ เขียนโค้ด วาดภาพ และเช็คระบบ AI',
    ].join('\n'),
  },
  general: {
    name: '🛠️ คำสั่งทั่วไป & ข้อมูลเซิร์ฟเวอร์',
    value: [
      '`/ping` • `/hello` • `/help` — เช็คสถานะ ทักทาย และดูคู่มือ',
      '`/serverinfo` — ดูข้อมูลเซิร์ฟเวอร์',
      '`/userinfo [@user]` — ดูโปรไฟล์ วันสร้างบัญชี และยศ',
      '`/rules` — แสดงการ์ดกฎประจำเซิร์ฟเวอร์พร้อมปุ่มกดรับทราบ',
    ].join('\n'),
  },
  mod: {
    name: '🛡️ ดูแลเซิร์ฟเวอร์, แจกยศ & ระบบตั๋ว',
    value: [
      '`/rolepanel [role1..4]` — สร้างแผงปุ่มกดรับยศ-ถอดยศอัตโนมัติ',
      '`/ticketpanel` — วางปุ่มเปิดตั๋วติดต่อแอดมินพร้อมฟอร์ม Popup + สร้างเธรด',
      '`/feedback` — เปิดหน้าต่างฟอร์มส่งข้อเสนอแนะถึงเซิร์ฟเวอร์',
      '`/announce [title] [message] [theme]` — สร้างการ์ดประกาศทางการ',
      '`/poll [question] [option1..4]` • `/say [message]` — โพลโหวตสด & บอทพูดแทน',
    ].join('\n'),
  },
  games: {
    name: '🎮 มินิเกม, ตู้กาชา & กิจกรรมกลุ่ม',
    value: [
      '`/gacha [pulls]` — สุ่มตู้กาชา 1 โรล / 10 โรล (การันตี SR+!)',
      '`/quiz` — เกมทายคำถามความรู้รอบตัว 4 ตัวเลือก',
      '`/team [players] [teams]` — สุ่มแบ่งทีมเล่นเกม + ปุ่มสลับทีมใหม่',
      '`/rps` • `/8ball` • `/roll` • `/coinflip` • `/choose` — มินิเกมครบชุด',
    ].join('\n'),
  },
  tools: {
    name: '🌐 เครื่องมือ & ข้อมูลสดเรียลไทม์',
    value: [
      '`/weather [city]` — เช็คสภาพอากาศและอุณหภูมิสดทั่วไทยและทั่วโลก',
      '`/crypto [symbol]` — เช็คราคาเหรียญคริปโตสด (USD & THB)',
      '`/translate [text] [to]` — แปลภาษาด่วน (ไทย/อังกฤษ/ญี่ปุ่น/เกาหลี/จีน)',
      '`/calc [expression]` — เครื่องคิดเลขด่วนและคำนวณหารค่าอาหาร',
    ].join('\n'),
  },
};

function buildHelpPayload(category = 'all') {
  const fields =
    category === 'all' || !HELP_SECTIONS[category]
      ? Object.values(HELP_SECTIONS)
      : [HELP_SECTIONS[category]];

  return {
    embeds: [
      createEmbed({
        title: '🤖 คู่มือคำสั่งทั้งหมดของบอท (41 คำสั่ง • Kirara AI & Music Lounge Edition!)',
        description:
          'กดปุ่มหมวดหมู่ด้านล่างเพื่อกรองดูคำสั่ง หรือลอง `/setup_music`, `/play`, `/custom_persona`, `/affection` และ `/rpg` ได้เลยค่ะ!',
        color: 0x5865f2,
        fields,
      }),
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: category === 'all' ? 1 : 2, label: '📋 ทั้งหมด (41)', custom_id: 'help:cat:all' },
          { type: 2, style: category === 'music' ? 3 : 2, label: '🎵 บอทเพลง Spotify/YT', custom_id: 'help:cat:music' },
          { type: 2, style: category === 'decor' ? 1 : 2, label: '🏰 แต่งเซิร์ฟ & ห้อง AI', custom_id: 'help:cat:decor' },
          { type: 2, style: category === 'ai' ? 1 : 2, label: '🌸 Kirara & AI', custom_id: 'help:cat:ai' },
        ],
      },
      {
        type: 1,
        components: [
          { type: 2, style: category === 'games' ? 1 : 2, label: '🎮 เกม & กาชา', custom_id: 'help:cat:games' },
          { type: 2, style: category === 'mod' ? 1 : 2, label: '🛡️ ยศ & ตั๋ว', custom_id: 'help:cat:mod' },
          { type: 2, style: category === 'tools' ? 1 : 2, label: '🌐 เครื่องมือสด', custom_id: 'help:cat:tools' },
          { type: 2, style: category === 'general' ? 1 : 2, label: '🛠️ ทั่วไป', custom_id: 'help:cat:general' },
        ],
      },
    ],
  };
}

async function handleSlashCommand(interaction, options = {}) {
  const { isSimulation = false, aiConfig = null } = options;
  const { data, member, guild_id, channel_id, guild_locale, locale } = interaction;
  const commandName = data?.name;
  const invoker = getInvoker(interaction);
  const invokerName = getDisplayName(invoker, member);

  switch (commandName) {
    // ================= 🏰 หมวดสร้างห้องคุยกับบอท & ตกแต่งเซิร์ฟเวอร์ =================
    case 'setup_aichat': {
      const mode = getOption(data, 'mode') || 'create_new';
      if (mode === 'current_channel') {
        const payload = await executeSetupAiChat(interaction, options);
        return {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: payload,
        };
      }
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        () => executeSetupAiChat(interaction, options)
      );
    }

    case 'setup_server': {
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        () => executeSetupServer(interaction, invokerName, options)
      );
    }

    case 'decorate_channel': {
      return executeDecorateChannel(interaction, isSimulation);
    }

    case 'create_roles': {
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        () => executeCreateAestheticRoles(interaction, options)
      );
    }

    case 'decor_banner': {
      const style = getOption(data, 'style') || 'welcome_pink';
      const title = getOption(data, 'title');
      const subtitle = getOption(data, 'subtitle');
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildDecorBannerPayload(style, title, subtitle),
      };
    }

    // ================= 🎵 หมวดบอทเพลง & ห้องส่งลิงก์เพลง (Spotify & YouTube) =================
    case 'setup_music': {
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        () => executeSetupMusicRoom(interaction, options)
      );
    }

    case 'play': {
      const query = getOption(data, 'query') || 'เพลงฮิต';
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        () =>
          enqueueAndBuildPlayerPayload({
            guildId: guild_id || channel_id || 'dm',
            query,
            requesterId: invoker.id,
            requesterName: invokerName,
          })
      );
    }

    case 'music_panel': {
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildKanopiMusicPlayerPayload(guild_id || channel_id || 'dm'),
      };
    }

    // ================= 🧠 หมวด AstrBot AI Agent =================
    case 'ai': {
      const prompt = getOption(data, 'prompt') || 'สวัสดี!';
      const persona = getOption(data, 'persona') || null;
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        () =>
          generateAiChatPayload({
            prompt,
            personaKey: persona,
            userId: invoker.id,
            channelId: channel_id,
            invokerName,
            overrideConfig: aiConfig,
          })
      );
    }

    case 'persona': {
      const style = getOption(data, 'style');
      if (style === 'custom' && resolveActivePersona(invoker.id, 'custom').key !== 'custom') {
        return buildCustomPersonaModal(invoker.id);
      }
      let updated = false;
      if (style) {
        setUserPersonaKey(invoker.id, style);
        updated = true;
      }
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildPersonaSelectorPayload(invoker.id, invokerName, updated),
      };
    }

    case 'custom_persona': {
      const cpName = getOption(data, 'name');
      const cpTraits = getOption(data, 'traits');
      const cpCallUser = getOption(data, 'call_user');

      if (!cpName && !cpTraits) {
        return buildCustomPersonaModal(invoker.id);
      }

      setCustomPersona(invoker.id, {
        name: cpName || 'คิราระ',
        callUserAs: cpCallUser || '',
        traits: cpTraits || 'สาวน้อยน่ารัก สดใส ขี้อ้อน คอยให้กำลังใจเสมอ',
      });
      setUserPersonaKey(invoker.id, 'custom');

      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildPersonaSelectorPayload(invoker.id, invokerName, true),
      };
    }

    case 'affection': {
      const active = resolveActivePersona(invoker.id, null, invokerName);
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildAffectionCardPayload({
          userId: invoker.id,
          invokerName,
          personaName: active.name,
          activePersonaKey: active.key,
        }),
      };
    }

    case 'rpg': {
      const worldKey = getOption(data, 'world') || 'isekai';
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        () =>
          runKiraraRpgTurn({
            userId: invoker.id,
            channelId: channel_id,
            invokerName,
            worldKey,
            reset: true,
            callLlmCompletionFn: callLlmCompletion,
            overrideConfig: aiConfig,
          })
      );
    }

    case 'summarize': {
      const text = getOption(data, 'text') || '';
      const format = getOption(data, 'format') || 'bullets';
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        () => generateSummaryPayload(text, format, invokerName, aiConfig)
      );
    }

    case 'code': {
      const task = getOption(data, 'task') || '';
      const language = getOption(data, 'language') || 'JavaScript';
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        () => generateCodeHelperPayload(task, language, invokerName, aiConfig)
      );
    }

    case 'imagine': {
      const prompt = getOption(data, 'prompt') || 'magical starry cat';
      const style = getOption(data, 'style') || 'anime';
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        () => buildImaginePayload(prompt, style, invokerName)
      );
    }

    case 'aistatus': {
      const checkLive =
        !isSimulation &&
        typeof options.onDeferredFollowup === 'function' &&
        Boolean(interaction.token);
      if (checkLive) {
        return respondOrDefer(
          interaction,
          options,
          InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
          () => buildAiStatusPayload(invoker.id, invokerName, aiConfig, { checkLive: true })
        );
      }
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: await buildAiStatusPayload(invoker.id, invokerName, aiConfig, { checkLive: false }),
      };
    }

    // ================= 🛠️ หมวดทั่วไป & เดิมทั้งหมด =================
    case 'ping': {
      const createdSec = snowflakeToUnixSeconds(interaction.id);
      const latencyNote = createdSec
        ? ` • เวลาเซิร์ฟเวอร์ <t:${Math.floor(Date.now() / 1000)}:T>`
        : '';
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: `🏓 **Pong!** สวัสดีค่ะ **@${invokerName}** หนูออนไลน์พร้อมช่วยดูแลทั้ง 35 คำสั่งแล้วค่ะ!${latencyNote}`,
          flags: InteractionResponseFlags.EPHEMERAL,
        },
      };
    }

    case 'hello': {
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: `👋 สวัสดีค่ะ **@${invokerName}**! มีอะไรให้ช่วย พิมพ์ \`/ai\` คุยกับหนูได้เลยนะคะ หรือพิมพ์ \`/help\` เพื่อดูคำสั่งทั้ง 35 คำสั่งค่ะ 😊`,
        },
      };
    }

    case '8ball': {
      const question = getOption(data, 'question') || '...';
      const answer = EIGHT_BALL_ANSWERS[Math.floor(Math.random() * EIGHT_BALL_ANSWERS.length)];
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          embeds: [
            createEmbed({
              title: '🔮 ลูกแก้ววิเศษ Magic 8-Ball',
              description: `**คำถาม:** ${question}\n\n**คำทำนาย:** ${answer}`,
              color: 0x9b59b6,
            }),
          ],
        },
      };
    }

    case 'serverinfo': {
      const guildId = guild_id || 'DM / ส่วนตัว';
      const createdUnix = snowflakeToUnixSeconds(guild_id);
      const lines = [
        `**🏰 Guild ID:** \`${guildId}\``,
        `**💬 Channel ID:** \`${channel_id || 'N/A'}\``,
        `**🌐 ภาษาเซิร์ฟเวอร์:** \`${guild_locale || locale || 'th'}\``,
      ];
      if (createdUnix) {
        lines.push(`**📅 สร้างเซิร์ฟเวอร์เมื่อ:** <t:${createdUnix}:D> (<t:${createdUnix}:R>)`);
      }
      lines.push(`**🙋 เรียกคำสั่งโดย:** @${invokerName}`);

      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          embeds: [
            createEmbed({
              title: '🏰 ข้อมูลเซิร์ฟเวอร์',
              description: lines.join('\n'),
              color: 0x57f287,
            }),
          ],
        },
      };
    }

    case 'userinfo': {
      const targetId = getOption(data, 'user') || invoker?.id;
      const targetUser =
        (targetId && data?.resolved?.users?.[targetId]) ||
        (targetId === invoker?.id ? invoker : { id: targetId, username: 'Unknown User' });
      const targetMember =
        (targetId && data?.resolved?.members?.[targetId]) ||
        (targetId === invoker?.id ? member : null);

      const displayName = getDisplayName(targetUser, targetMember);
      const createdUnix = snowflakeToUnixSeconds(targetUser?.id);
      const joinedUnix = targetMember?.joined_at
        ? Math.floor(new Date(targetMember.joined_at).getTime() / 1000)
        : null;

      const infoLines = [
        `**👤 ผู้ใช้:** <@${targetUser?.id || '0'}>`,
        `**🏷️ ชื่อที่แสดง:** ${displayName}`,
        `**🆔 Username:** \`${targetUser?.username || 'N/A'}\``,
        `**🔢 User ID:** \`${targetUser?.id || 'N/A'}\``,
        `**🤖 ประเภทบัญชี:** ${targetUser?.bot ? 'บอท (Bot)' : 'ผู้ใช้ทั่วไป'}`,
      ];

      if (createdUnix) {
        infoLines.push(`**🎂 สร้างบัญชีเมื่อ:** <t:${createdUnix}:D> (<t:${createdUnix}:R>)`);
      }
      if (joinedUnix) {
        infoLines.push(`**📥 เข้าเซิร์ฟเวอร์เมื่อ:** <t:${joinedUnix}:D>`);
      }
      if (Array.isArray(targetMember?.roles)) {
        infoLines.push(`**🛡️ จำนวนยศ (Roles):** ${targetMember.roles.length} บทบาท`);
      }

      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          embeds: [
            createEmbed({
              title: '👤 ข้อมูลโปรไฟล์ผู้ใช้',
              description: infoLines.join('\n'),
              color: 0xeb459e,
              thumbnailUrl: getAvatarUrl(targetUser),
            }),
          ],
        },
      };
    }

    case 'rules': {
      const customRules = getOption(data, 'custom_rules');
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildRulesPayload(customRules, 0, null),
      };
    }

    case 'say': {
      const message = getOption(data, 'message') || '(ไม่มีข้อความ)';
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: message,
          allowed_mentions: { parse: [] },
        },
      };
    }

    case 'announce': {
      if (!hasAnyPermission(interaction, [PERM_MANAGE_MESSAGES], isSimulation)) {
        return {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: '⛔ คำสั่ง `/announce` ใช้ได้เฉพาะแอดมินหรือผู้ดูแลข้อความเท่านั้นนะคะ',
            flags: InteractionResponseFlags.EPHEMERAL,
          },
        };
      }
      const title = getOption(data, 'title') || 'ประกาศจากทีมงาน';
      const msg = getOption(data, 'message') || '';
      const theme = getOption(data, 'theme') || 'blurple';
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildAnnouncePayload(title, msg, theme, invokerName),
      };
    }

    case 'poll': {
      const question = getOption(data, 'question') || 'คำถามโพล';
      const pollOptions = [
        getOption(data, 'option1') || 'ตัวเลือกที่ 1',
        getOption(data, 'option2') || 'ตัวเลือกที่ 2',
        getOption(data, 'option3'),
        getOption(data, 'option4'),
      ].filter(Boolean);
      const counts = pollOptions.map(() => 0);

      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildPollPayload(question, pollOptions, counts),
      };
    }

    case 'rolepanel':
      return buildRolePanelResponse(interaction, isSimulation);

    case 'ticketpanel':
      return buildTicketPanelResponse(interaction, isSimulation);

    case 'feedback':
      return buildFeedbackModalResponse();

    case 'gacha': {
      const pulls = Number(getOption(data, 'pulls')) === 10 ? 10 : 1;
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildGachaPayload(invokerName, pulls),
      };
    }

    case 'quiz':
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildQuizQuestionPayload(),
      };

    case 'team': {
      const rawPlayers = getOption(data, 'players') || '';
      const teamCount = Number(getOption(data, 'teams')) || 2;
      const playersList = rawPlayers
        .split(/[,|\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (playersList.length < 2) {
        return {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: '⚠️ กรุณาใส่รายชื่อผู้เล่นอย่างน้อย 2 คน คั่นด้วยเครื่องหมาย `,` เช่น `เอก, บอย, แนน, มิ้น`',
            flags: InteractionResponseFlags.EPHEMERAL,
          },
        };
      }

      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildTeamPayload(playersList, teamCount, invokerName),
      };
    }

    case 'roll': {
      const sides = Math.min(Math.max(Number(getOption(data, 'sides')) || 6, 2), 100000);
      const count = Math.min(Math.max(Number(getOption(data, 'count')) || 1, 1), 20);
      const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
      const total = rolls.reduce((a, b) => a + b, 0);

      const detail =
        count === 1
          ? `ทอยลูกเต๋า **D${sides}** ได้แต้ม: **🎯 ${rolls[0]}**`
          : `ทอยลูกเต๋า **${count}d${sides}**\nผลแต่ละลูก: \`[${rolls.join(', ')}]\`\nผลรวมทั้งหมด: **🎯 ${total}** แต้ม`;

      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          embeds: [
            createEmbed({
              title: '🎲 ทอยลูกเต๋า',
              description: `**@${invokerName}** ${detail}`,
              color: 0x3498db,
            }),
          ],
        },
      };
    }

    case 'coinflip':
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildCoinflipPayload(invokerName, 1),
      };

    case 'choose': {
      const rawChoices = getOption(data, 'choices') || '';
      const list = rawChoices
        .split(/[,/|]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (list.length < 2) {
        return {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: '⚠️ กรุณาใส่ตัวเลือกอย่างน้อย 2 ตัวเลือก คั่นด้วยเครื่องหมาย `,` เช่น `กะเพรา, ชาบู, ส้มตำ`',
            flags: InteractionResponseFlags.EPHEMERAL,
          },
        };
      }

      const winner = list[Math.floor(Math.random() * list.length)];
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          embeds: [
            createEmbed({
              title: '🎯 บอทช่วยเลือกให้แล้ว!',
              description: `**ตัวเลือกทั้งหมด:** ${list.map((c) => `\`${c}\``).join(', ')}\n\n✨ **คำตอบที่เลือกคือ:** **${winner}**!`,
              color: 0xe67e22,
            }),
          ],
        },
      };
    }

    case 'rps':
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          embeds: [
            createEmbed({
              title: '✊✋✌️ เป่ายิ้งฉุบกับบอท!',
              description: `มาดวลกันหน่อย **@${invokerName}**! กดปุ่มเลือกอาวุธของคุณด้านล่างได้เลย 👇`,
              color: 0x5865f2,
            }),
          ],
          components: buildRpsComponents(),
        },
      };

    case 'weather': {
      const city = getOption(data, 'city') || 'กรุงเทพ';
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        async () => ({ embeds: [await fetchWeatherEmbed(city)] })
      );
    }

    case 'crypto': {
      const symbol = getOption(data, 'symbol') || 'BTC';
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        async () => ({ embeds: [await fetchCryptoEmbed(symbol)] })
      );
    }

    case 'translate': {
      const text = getOption(data, 'text') || '';
      const to = getOption(data, 'to') || 'th';
      return respondOrDefer(
        interaction,
        options,
        InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        async () => ({ embeds: [await fetchTranslationEmbed(text, to)] })
      );
    }

    case 'calc': {
      const expr = getOption(data, 'expression') || '';
      try {
        const result = evaluateSafeMath(expr);
        const formatted = Number.isInteger(result)
          ? result.toLocaleString('en-US')
          : Number(result.toFixed(6)).toLocaleString('en-US', { maximumFractionDigits: 6 });

        return {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            embeds: [
              createEmbed({
                title: '🧮 เครื่องคิดเลขด่วน',
                description: `**โจทย์:** \`${expr}\`\n**ผลลัพธ์:** **= ${formatted}**`,
                color: 0x2ecc71,
              }),
            ],
          },
        };
      } catch (err) {
        return {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: `⚠️ คำนวณไม่สำเร็จ: ${err.message}\nตัวอย่างที่รองรับ: \`(1450 + 10%) / 4\`, \`2^10\`, \`sqrt(144)\``,
            flags: InteractionResponseFlags.EPHEMERAL,
          },
        };
      }
    }

    case 'help':
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildHelpPayload('all'),
      };

    default:
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: `❌ ไม่รู้จักคำสั่ง \`/${commandName}\` ค่ะ ลองพิมพ์ \`/help\` เพื่อดูคำสั่งทั้งหมดนะคะ`,
          flags: InteractionResponseFlags.EPHEMERAL,
        },
      };
  }
}

async function handleComponentInteraction(interaction, options = {}) {
  const { isSimulation = false, aiConfig = null } = options;
  const customId = interaction.data?.custom_id || '';
  const invoker = getInvoker(interaction);
  const invokerName = getDisplayName(invoker, interaction.member);

  // ================= 🧠 ปุ่มโต้ตอบหมวด AstrBot AI & ห้องแชทบอท =================
  // A0. ปุ่มกดพิมพ์คุยสดในห้อง #คุยกับ-ai -> เด้งช่องแชททันที!
  if (customId.startsWith('aichat:talk:')) {
    const personaKey = customId.split(':')[2] || 'astr';
    return buildQuickAiTalkModal(personaKey);
  }

  // A0b. ปุ่มเปิด Thread แชทส่วนตัวกับ AI
  if (customId === 'aichat:thread') {
    return handleCreateAiChatThread(interaction, invokerName, isSimulation);
  }

  // A1. ปุ่ม "💬 พิมพ์คุยต่อ" -> เปิดหน้าต่าง Modal
  if (customId.startsWith('ai:followup:')) {
    const personaKey = customId.split(':')[2] || 'astr';
    return buildAiFollowupModalResponse(personaKey);
  }

  // A2. ปุ่ม "🎭 ลองให้บุคลิกอื่นตอบ" -> ตอบคำถามเดิมใหม่ในบุคลิกใหม่
  if (customId.startsWith('ai:restyle:')) {
    const targetPersona = customId.split(':')[2] || 'neko';
    const existingEmbed = interaction.message?.embeds?.[0];
    const originalPrompt =
      existingEmbed?.fields?.[0]?.value ||
      existingEmbed?.description?.slice(0, 300) ||
      interaction.message?.content?.slice(0, 300) ||
      'สวัสดีค่ะ!';

    return respondOrDefer(
      interaction,
      options,
      InteractionResponseType.DEFERRED_UPDATE_MESSAGE,
      () =>
        generateAiChatPayload({
          prompt: originalPrompt,
          personaKey: targetPersona,
          userId: invoker.id,
          channelId: interaction.channel_id,
          invokerName,
          overrideConfig: aiConfig,
        })
    );
  }

  // A3. ปุ่ม "🧹 ล้างความจำแชท"
  if (customId === 'ai:clear') {
    const sessionKey = `${interaction.channel_id || 'dm'}:${invoker.id || 'anon'}`;
    clearConversationHistory(sessionKey);
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `🧹 ล้างความจำบทสนทนาของ **@${invokerName}** เรียบร้อยแล้วค่ะ เริ่มคุยเรื่องใหม่ได้เลยนะคะ! ✨`,
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }

  // A4. ปุ่มสลับบุคลิกในหน้า /persona
  if (customId.startsWith('persona:set:')) {
    const chosenKey = customId.split(':')[2] || 'astr';
    setUserPersonaKey(invoker.id, chosenKey);
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: buildPersonaSelectorPayload(invoker.id, invokerName, true),
    };
  }

  // A5. ปุ่มวาดภาพมุมใหม่ในหน้า /imagine
  if (customId.startsWith('imagine:reroll:')) {
    const styleKey = customId.split(':')[2] || 'anime';
    const desc = interaction.message?.embeds?.[0]?.description || '';
    const promptMatch = desc.match(/`([^`]+)`/);
    const prompt = promptMatch ? promptMatch[1] : 'cute robot cat in starry sky';
    return respondOrDefer(
      interaction,
      options,
      InteractionResponseType.DEFERRED_UPDATE_MESSAGE,
      () => buildImaginePayload(prompt, styleKey, invokerName)
    );
  }

  // A6. ปุ่มเปิดหน้าต่างปั้นนิสัยตัวละครเอง (Kirara Custom Persona Modal)
  if (customId === 'kirara:persona_modal_open') {
    return buildCustomPersonaModal(invoker.id);
  }

  // A7. ปุ่มดูสมุดค่าความสนิทสนม + ปุ่มลูบหัว / ป้อนเค้ก
  if (customId === 'kirara:affection:view') {
    const active = resolveActivePersona(invoker.id, null, invokerName);
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: buildAffectionCardPayload({
        userId: invoker.id,
        invokerName,
        personaName: active.name,
        activePersonaKey: active.key,
      }),
    };
  }

  if (customId === 'kirara:affection:headpat' || customId === 'kirara:affection:cake') {
    const actionType = customId.endsWith(':cake') ? 'cake' : 'headpat';
    const active = resolveActivePersona(invoker.id, null, invokerName);
    return respondOrDefer(
      interaction,
      options,
      InteractionResponseType.DEFERRED_UPDATE_MESSAGE,
      () =>
        performAffectionInteraction({
          userId: invoker.id,
          invokerName,
          actionType,
          personaName: active.name,
          personaSystemPrompt: active.systemPrompt,
          activePersonaKey: active.key,
          callLlmCompletionFn: callLlmCompletion,
          overrideConfig: aiConfig,
        })
    );
  }

  // A8. ปุ่มเริ่ม / เดินเนื้อเรื่อง Kirara Immersive RPG
  if (customId.startsWith('kirara:rpg_start:')) {
    const worldKey = customId.split(':')[2] || 'isekai';
    return respondOrDefer(
      interaction,
      options,
      InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
      () =>
        runKiraraRpgTurn({
          userId: invoker.id,
          channelId: interaction.channel_id,
          invokerName,
          worldKey,
          reset: true,
          callLlmCompletionFn: callLlmCompletion,
          overrideConfig: aiConfig,
        })
    );
  }

  if (customId.startsWith('kirara:rpg_step:')) {
    const parts = customId.split(':');
    const worldKey = parts[2] || 'isekai';
    const choiceIndex = Number.parseInt(parts[3], 10) || 0;
    return respondOrDefer(
      interaction,
      options,
      InteractionResponseType.DEFERRED_UPDATE_MESSAGE,
      () =>
        runKiraraRpgTurn({
          userId: invoker.id,
          channelId: interaction.channel_id,
          invokerName,
          worldKey,
          choiceIndex,
          callLlmCompletionFn: callLlmCompletion,
          overrideConfig: aiConfig,
        })
    );
  }

  if (customId.startsWith('kirara:rpg_reset:')) {
    const worldKey = customId.split(':')[2] || 'isekai';
    return respondOrDefer(
      interaction,
      options,
      InteractionResponseType.DEFERRED_UPDATE_MESSAGE,
      () =>
        runKiraraRpgTurn({
          userId: invoker.id,
          channelId: interaction.channel_id,
          invokerName,
          worldKey,
          reset: true,
          callLlmCompletionFn: callLlmCompletion,
          overrideConfig: aiConfig,
        })
    );
  }

  if (customId.startsWith('kirara:rpg_custom:')) {
    const worldKey = customId.split(':')[2] || 'isekai';
    return buildRpgCustomActionModal(worldKey);
  }

  // A9. ปุ่มซิงค์คำสั่งใหม่ทั้งหมดเข้าระบบ Discord ในคลิกเดียว!
  if (customId === 'kirara:sync_commands') {
    return respondOrDefer(
      interaction,
      options,
      InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
      async () => {
        const res = await syncDiscordCommandsLive(interaction.guild_id);
        return {
          content: res.message,
        };
      },
      { ephemeral: true }
    );
  }

  // ================= 🎵 หมวดปุ่มกดและดรอปดาวน์บอทเพลง (Kanopi Style) =================
  if (customId === 'music:setup_quick') {
    return respondOrDefer(
      interaction,
      options,
      InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
      () => executeSetupMusicRoom(interaction, options)
    );
  }

  if (customId === 'music:add_modal') {
    return buildMusicLinkModal();
  }

  if (customId === 'music:select_track') {
    const selectedVal = interaction.data?.values?.[0] ?? 'q_0';
    const guildKey = interaction.guild_id || interaction.channel_id || 'dm';
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: handleMusicTrackSelect(guildKey, selectedVal, invoker.id, invokerName),
    };
  }

  if (customId.startsWith('music:ctl:')) {
    const action = customId.split(':')[2] || 'toggle';
    const guildKey = interaction.guild_id || interaction.channel_id || 'dm';
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: handleMusicControlButton(guildKey, action, invokerName),
    };
  }

  // ================= หมวดปุ่มกดเดิมทั้งหมด =================
  // 1. หมวดหมู่หน้า /help
  if (customId.startsWith('help:cat:')) {
    const cat = customId.split(':')[2] || 'all';
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: buildHelpPayload(cat),
    };
  }

  // 2. โพลโหวตสด
  if (customId.startsWith('poll_vote:') || customId === 'poll_1' || customId === 'poll_2') {
    const voteIndex = customId.startsWith('poll_vote:')
      ? Number.parseInt(customId.split(':')[1], 10)
      : customId === 'poll_1'
        ? 0
        : 1;

    const existingEmbed = interaction.message?.embeds?.[0];
    if (existingEmbed?.fields?.length >= 2) {
      const rawDesc = existingEmbed.description || 'คำถามโพล';
      const question = rawDesc.replace(/^\*\*|\*\*$/g, '');

      const pollOptions = existingEmbed.fields.map((f, idx) => {
        const prefix = `${NUMBER_EMOJIS[idx]} `;
        return f.name.startsWith(prefix) ? f.name.slice(prefix.length) : f.name;
      });

      const counts = existingEmbed.fields.map((f) => {
        const match = f.value?.match(/\*\*(\d+)\*\*/);
        return match ? Number.parseInt(match[1], 10) : 0;
      });

      if (voteIndex >= 0 && voteIndex < counts.length) {
        counts[voteIndex] += 1;
      }

      return {
        type: InteractionResponseType.UPDATE_MESSAGE,
        data: buildPollPayload(question, pollOptions, counts, invokerName),
      };
    }

    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `✅ **@${invokerName}** โหวตตัวเลือกที่ ${voteIndex + 1} เรียบร้อยแล้ว!`,
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }

  // 3. มินิเกมเป่ายิ้งฉุบ
  if (customId.startsWith('rps:')) {
    const playerKey = customId.split(':')[1];
    const playerMove = RPS_MOVES[playerKey];
    if (playerMove) {
      const moveKeys = Object.keys(RPS_MOVES);
      const botKey = moveKeys[Math.floor(Math.random() * moveKeys.length)];
      const botMove = RPS_MOVES[botKey];

      let outcomeText;
      let color;
      if (playerKey === botKey) {
        outcomeText = '🤝 **เสมอกัน!** ใจตรงกันซะด้วย ลองอีกตาไหม?';
        color = 0xfee75c;
      } else if (playerMove.beats === botKey) {
        outcomeText = `🎉 **@${invokerName} ชนะ!** สุดยอดไปเลย!`;
        color = 0x57f287;
      } else {
        outcomeText = '😎 **บอทชนะ!** ตาหน้าเอาใหม่นะ!';
        color = 0xed4245;
      }

      return {
        type: InteractionResponseType.UPDATE_MESSAGE,
        data: {
          embeds: [
            createEmbed({
              title: '✊✋✌️ ผลการดวลเป่ายิ้งฉุบ!',
              description: [
                `**@${invokerName} ออก:** ${playerMove.emoji} ${playerMove.label}`,
                `**🤖 บอทออก:** ${botMove.emoji} ${botMove.label}`,
                '',
                outcomeText,
              ].join('\n'),
              color,
              footerText: 'กดปุ่มด้านล่างเพื่อดวลต่อได้ทันที!',
            }),
          ],
          components: buildRpsComponents(),
        },
      };
    }
  }

  // 4. โยนเหรียญซ้ำ
  if (customId.startsWith('coinflip:again')) {
    const round = Number.parseInt(customId.split(':')[2], 10) || 2;
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: buildCoinflipPayload(invokerName, round),
    };
  }

  // 5. สุ่มตู้กาชาต่อ
  if (customId.startsWith('gacha:pull:')) {
    const count = Number.parseInt(customId.split(':')[2], 10) === 10 ? 10 : 1;
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: buildGachaPayload(invokerName, count),
    };
  }

  // 6. เกมทายคำถาม /quiz
  if (customId.startsWith('quiz:ans:')) {
    const parts = customId.split(':');
    const qIdx = Number.parseInt(parts[2], 10);
    const pickedIdx = Number.parseInt(parts[3], 10);
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: buildQuizAnswerPayload(qIdx, pickedIdx, invokerName),
    };
  }

  if (customId.startsWith('quiz:next:')) {
    const prevIdx = Number.parseInt(customId.split(':')[2], 10);
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: buildQuizQuestionPayload(prevIdx),
    };
  }

  // 7. สุ่มจับทีมใหม่ /team
  if (customId.startsWith('team:reshuffle:')) {
    const numTeams = Number.parseInt(customId.split(':')[2], 10) || 2;
    const existingEmbed = interaction.message?.embeds?.[0];
    const players = extractPlayersFromTeamEmbed(existingEmbed);
    if (players.length >= 2) {
      return {
        type: InteractionResponseType.UPDATE_MESSAGE,
        data: buildTeamPayload(players, numTeams, invokerName),
      };
    }
  }

  // 8. ปุ่มกดรับยศ-ถอดยศ Self-Role
  if (customId.startsWith('selfrole:')) {
    const roleId = customId.slice('selfrole:'.length);
    return handleSelfRoleButton(interaction, roleId, isSimulation);
  }

  // 9. ปุ่มเปิดตั๋ว -> เด้งหน้าต่าง Modal
  if (customId === 'ticket:open') {
    return buildTicketModalResponse();
  }

  // 10. ปุ่มปิดตั๋ว
  if (customId.startsWith('ticket:close:')) {
    const ticketCode = customId.split(':')[2] || '';
    const oldEmbed = interaction.message?.embeds?.[0] || {};
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: {
        embeds: [
          {
            ...oldEmbed,
            title: `🔒 [ปิดตั๋วแล้ว] ตั๋วหมายเลข #${ticketCode}`,
            color: 0x95a5a6,
            footer: { text: `ปิดตั๋วเรียบร้อยโดย @${invokerName}` },
          },
        ],
        components: [],
      },
    };
  }

  // 11. ปุ่มโหวตเห็นด้วยในการ์ด Feedback
  if (customId.startsWith('feedback:upvote:')) {
    const current = Number.parseInt(customId.split(':')[2], 10) || 0;
    const next = current + 1;
    const oldEmbed = interaction.message?.embeds?.[0];
    const topic = (oldEmbed?.title || 'ข้อเสนอแนะ').replace(/^💡 ข้อเสนอแนะ:\s*/, '');
    const content = oldEmbed?.description || '';
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: buildFeedbackCardPayload(topic, content, invokerName, next),
    };
  }

  // 12. ปุ่มยอมรับกฎเซิร์ฟเวอร์ /rules
  if (customId.startsWith('rules:ack:')) {
    const current = Number.parseInt(customId.split(':')[2], 10) || 0;
    const next = current + 1;
    const oldEmbed = interaction.message?.embeds?.[0];
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: {
        embeds: [
          {
            ...oldEmbed,
            footer: { text: `รับทราบกฎแล้ว ${next} ครั้ง • ล่าสุดโดย @${invokerName}` },
          },
        ],
        components: [
          {
            type: 1,
            components: [
              {
                type: 2,
                style: 3,
                label: `✅ อ่านและยอมรับกฎเซิร์ฟเวอร์ (${next})`,
                custom_id: `rules:ack:${next}`,
              },
            ],
          },
        ],
      },
    };
  }

  return {
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      content: '⚠️ ไม่รู้จักปุ่มกดนี้ หรือปุ่มหมดอายุแล้วนะคะ',
      flags: InteractionResponseFlags.EPHEMERAL,
    },
  };
}

async function handleModalSubmit(interaction, options = {}) {
  const { isSimulation = false, aiConfig = null } = options;
  const customId = interaction.data?.custom_id || '';
  const invoker = getInvoker(interaction);
  const invokerName = getDisplayName(invoker, interaction.member);

  // ส่งคำถามต่อเนื่องจากปุ่ม "💬 พิมพ์คุยต่อ" หรือปุ่มห้องแชท #คุยกับ-ai
  if (customId.startsWith('ai:followup_submit:')) {
    const personaKey = customId.split(':')[2] || 'astr';
    const fields = extractModalFields(interaction);
    const followupPrompt = fields.followup_prompt || 'ช่วยอธิบายเพิ่มเติมหน่อยค่ะ';
    // ดึงเฉพาะข้อความแชทล้วนของบอท (ไม่ดึง Embed ป้ายประกาศของแผงห้อง #คุยกับ-ai มาปนในประวัติ!)
    const hasEmbed =
      Array.isArray(interaction.message?.embeds) && interaction.message.embeds.length > 0;
    const priorContext =
      !hasEmbed && interaction.message?.content ? interaction.message.content : null;

    return respondOrDefer(
      interaction,
      options,
      InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
      () =>
        generateAiChatPayload({
          prompt: followupPrompt,
          personaKey,
          userId: invoker.id,
          channelId: interaction.channel_id,
          invokerName,
          priorContext,
          overrideConfig: aiConfig,
        })
    );
  }

  if (customId === 'kirara:persona_modal_submit') {
    const fields = extractModalFields(interaction);
    setCustomPersona(invoker.id, {
      name: fields.cp_name || 'คิราระ',
      callUserAs: fields.cp_call_user || '',
      traits: fields.cp_traits || 'สาวน้อยน่ารัก สดใส ขี้อ้อน คอยให้กำลังใจเสมอ',
    });
    setUserPersonaKey(invoker.id, 'custom');
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: buildPersonaSelectorPayload(invoker.id, invokerName, true),
    };
  }

  if (customId.startsWith('kirara:rpg_custom_submit:')) {
    const worldKey = customId.split(':')[2] || 'isekai';
    const fields = extractModalFields(interaction);
    const customAction = fields.rpg_action || 'สำรวจรอบๆ อย่างระมัดระวัง';
    return respondOrDefer(
      interaction,
      options,
      InteractionResponseType.DEFERRED_UPDATE_MESSAGE,
      () =>
        runKiraraRpgTurn({
          userId: invoker.id,
          channelId: interaction.channel_id,
          invokerName,
          worldKey,
          customAction,
          callLlmCompletionFn: callLlmCompletion,
          overrideConfig: aiConfig,
        })
    );
  }

  if (customId === 'music:add_submit') {
    const fields = extractModalFields(interaction);
    const query = fields.music_query || 'เพลงฮิต';
    const guildKey = interaction.guild_id || interaction.channel_id || 'dm';
    const responseType = interaction.message
      ? InteractionResponseType.DEFERRED_UPDATE_MESSAGE
      : InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE;
    return respondOrDefer(interaction, options, responseType, () =>
      enqueueAndBuildPlayerPayload({
        guildId: guildKey,
        query,
        requesterId: invoker.id,
        requesterName: invokerName,
      })
    );
  }

  if (customId === 'ticket:submit') {
    return handleTicketModalSubmit(interaction, invokerName, isSimulation);
  }

  if (customId === 'feedback:submit') {
    const fields = extractModalFields(interaction);
    const topic = fields.fb_topic || 'ข้อเสนอแนะทั่วไป';
    const content = fields.fb_content || '-';
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: buildFeedbackCardPayload(topic, content, invokerName, 1),
    };
  }

  return {
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      content: '✅ ได้รับข้อมูลจากแบบฟอร์มเรียบร้อยแล้วค่ะ!',
      flags: InteractionResponseFlags.EPHEMERAL,
    },
  };
}

/**
 * ประมวลผล Discord Interaction Payload (รองรับ Slash Commands, ปุ่มกด, Modal Forms และ Deferred AI Agent)
 */
export async function processInteraction(interaction, options = {}) {
  if (!interaction || typeof interaction !== 'object') {
    return null;
  }

  if (interaction.type === InteractionType.PING) {
    return { type: InteractionResponseType.PONG };
  }

  if (interaction.type === InteractionType.APPLICATION_COMMAND) {
    return handleSlashCommand(interaction, options);
  }

  if (interaction.type === InteractionType.MESSAGE_COMPONENT) {
    return handleComponentInteraction(interaction, options);
  }

  if (interaction.type === InteractionType.MODAL_SUBMIT) {
    return handleModalSubmit(interaction, options);
  }

  return null;
}

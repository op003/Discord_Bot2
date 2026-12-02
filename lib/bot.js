import {
  InteractionType,
  InteractionResponseType,
  InteractionResponseFlags,
} from 'discord-interactions';

const DISCORD_EPOCH = 1420070400000n;
const NUMBER_EMOJIS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣'];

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
      text: footerText || 'Discord Bot • รันแบบ Serverless บน Vercel',
    },
  };
  if (fields?.length) embedObj.fields = fields;
  if (thumbnailUrl) embedObj.thumbnail = { url: thumbnailUrl };
  return embedObj;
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
        type: 1, // Action Row
        components: options.map((opt, idx) => ({
          type: 2, // Button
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

function handleSlashCommand(interaction) {
  const { data, member, guild_id, channel_id, guild_locale, locale } = interaction;
  const commandName = data?.name;
  const invoker = getInvoker(interaction);
  const invokerName = getDisplayName(invoker, member);

  switch (commandName) {
    case 'ping': {
      const createdSec = snowflakeToUnixSeconds(interaction.id);
      const latencyNote = createdSec
        ? ` • เวลาเซิร์ฟเวอร์ <t:${Math.floor(Date.now() / 1000)}:T>`
        : '';
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: `🏓 **Pong!** สวัสดีครับ **@${invokerName}** บอทออนไลน์พร้อมใช้งาน!${latencyNote}`,
          flags: InteractionResponseFlags.EPHEMERAL,
        },
      };
    }

    case 'hello': {
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: `👋 สวัสดีครับ **@${invokerName}**! ผมคือ Discord Bot ของคุณ พิมพ์ \`/help\` เพื่อดูคำสั่งทั้งหมดได้เลยครับ!`,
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

    case 'say': {
      const message = getOption(data, 'message') || '(ไม่มีข้อความ)';
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: message,
          // ป้องกันการแอบอ้างแท็ก @everyone หรือ @here ผ่านบอท
          allowed_mentions: { parse: [] },
        },
      };
    }

    case 'poll': {
      const question = getOption(data, 'question') || 'คำถามโพล';
      const options = [
        getOption(data, 'option1') || 'ตัวเลือกที่ 1',
        getOption(data, 'option2') || 'ตัวเลือกที่ 2',
        getOption(data, 'option3'),
        getOption(data, 'option4'),
      ].filter(Boolean);
      const counts = options.map(() => 0);

      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildPollPayload(question, options, counts),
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

    case 'coinflip': {
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: buildCoinflipPayload(invokerName, 1),
      };
    }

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
            content: '⚠️ กรุณาใส่ตัวเลือกอย่างน้อย 2 ตัวเลือก คั่นด้วยเครื่องหมายจุลภาค `,` เช่น `กะเพรา, ชาบู, ส้มตำ`',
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

    case 'rps': {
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
    }

    case 'help': {
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          embeds: [
            createEmbed({
              title: '🤖 รายการคำสั่งทั้งหมดของบอท',
              description: 'พิมพ์ `/` ในช่องแชทเพื่อเรียกใช้งานคำสั่งต่างๆ ได้เลย!',
              color: 0x5865f2,
              fields: [
                {
                  name: '🛠️ คำสั่งทั่วไป & ข้อมูล',
                  value: [
                    '`/ping` — เช็คสถานะบอท',
                    '`/hello` — ทักทายบอท',
                    '`/serverinfo` — ดูข้อมูลเซิร์ฟเวอร์',
                    '`/userinfo [@user]` — ดูข้อมูลโปรไฟล์ผู้ใช้',
                    '`/say [ข้อความ]` — ให้บอทพูดข้อความแทนคุณ',
                    '`/help` — ดูคำสั่งทั้งหมดหน้านี้',
                  ].join('\n'),
                },
                {
                  name: '🎮 มินิเกม & กิจกรรมในแชท',
                  value: [
                    '`/poll [คำถาม] [ตัวเลือก1] [ตัวเลือก2] ...` — สร้างโพลโหวตแบบปุ่มกดสด',
                    '`/8ball [คำถาม]` — ถามลูกแก้ววิเศษทำนายดวง',
                    '`/rps` — ดวลเป่ายิ้งฉุบกับบอท',
                    '`/roll [หน้า] [จำนวน]` — ทอยลูกเต๋าสุ่มแต้ม',
                    '`/coinflip` — โยนเหรียญเสี่ยงทายหัว-ก้อย',
                    '`/choose [ตัวเลือก1, ตัวเลือก2, ...]` — ให้บอทช่วยสุ่มตัดสินใจ',
                  ].join('\n'),
                },
              ],
            }),
          ],
        },
      };
    }

    default:
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: `❌ ไม่รู้จักคำสั่ง \`/${commandName}\` ครับ ลองพิมพ์ \`/help\` เพื่อดูคำสั่งทั้งหมดนะ`,
          flags: InteractionResponseFlags.EPHEMERAL,
        },
      };
  }
}

function handleComponentInteraction(interaction) {
  const customId = interaction.data?.custom_id || '';
  const invoker = getInvoker(interaction);
  const invokerName = getDisplayName(invoker, interaction.member);

  // 1. ระบบโหวตโพล (รองรับทั้ง poll_vote:0..3 และรหัสเดิม poll_1 / poll_2)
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

      const options = existingEmbed.fields.map((f, idx) => {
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
        data: buildPollPayload(question, options, counts, invokerName),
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

  // 2. มินิเกมเป่ายิ้งฉุบ (rps:rock | rps:paper | rps:scissors)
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

  // 3. โยนเหรียญซ้ำ (coinflip:again:N)
  if (customId.startsWith('coinflip:again')) {
    const round = Number.parseInt(customId.split(':')[2], 10) || 2;
    return {
      type: InteractionResponseType.UPDATE_MESSAGE,
      data: buildCoinflipPayload(invokerName, round),
    };
  }

  return {
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      content: '⚠️ ไม่รู้จักปุ่มกดนี้ หรือปุ่มหมดอายุแล้วครับ',
      flags: InteractionResponseFlags.EPHEMERAL,
    },
  };
}

/**
 * ประมวลผล Discord Interaction Payload และคืนค่า Response Object ตามมาตรฐาน Discord API
 */
export function processInteraction(interaction) {
  if (!interaction || typeof interaction !== 'object') {
    return null;
  }

  if (interaction.type === InteractionType.PING) {
    return { type: InteractionResponseType.PONG };
  }

  if (interaction.type === InteractionType.APPLICATION_COMMAND) {
    return handleSlashCommand(interaction);
  }

  if (interaction.type === InteractionType.MESSAGE_COMPONENT) {
    return handleComponentInteraction(interaction);
  }

  return null;
}

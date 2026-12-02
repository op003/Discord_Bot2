import { InteractionResponseType, InteractionResponseFlags } from 'discord-interactions';

const DISCORD_API = 'https://discord.com/api/v10';

const PERM_ADMINISTRATOR = 1n << 3n;
const PERM_MANAGE_MESSAGES = 1n << 13n;
const PERM_MANAGE_ROLES = 1n << 28n;

const ANNOUNCE_THEMES = {
  blurple: { color: 0x5865f2, icon: '📢' },
  green: { color: 0x57f287, icon: '✅' },
  gold: { color: 0xf1c40f, icon: '🌟' },
  red: { color: 0xed4245, icon: '🚨' },
  purple: { color: 0x9b59b6, icon: '✨' },
};

export function hasAnyPermission(interaction, permBits, isSimulation = false) {
  if (isSimulation) return true;
  const raw = interaction.member?.permissions;
  if (!raw) return true; // กรณีทดสอบใน DM
  try {
    const p = BigInt(raw);
    if ((p & PERM_ADMINISTRATOR) !== 0n) return true;
    return permBits.some((bit) => (p & bit) !== 0n);
  } catch {
    return false;
  }
}

export function extractModalFields(interaction) {
  const values = {};
  const rows = interaction.data?.components || [];
  for (const row of rows) {
    for (const comp of row.components || []) {
      if (comp.custom_id) {
        values[comp.custom_id] = comp.value ?? '';
      }
    }
  }
  return values;
}

export function buildRulesPayload(customRulesRaw, ackCount = 0, lastUser = null) {
  const rulesList = customRulesRaw
    ? String(customRulesRaw)
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
    : [
        'พูดจาสุภาพ ให้เกียรติเพื่อนสมาชิกทุกคน ไม่บูลลี่หรือคุกคามผู้อื่น',
        'ห้ามส่งสแปม โฆษณา ลิงก์พนัน หรือเนื้อหาผิดกฎหมาย/NSFW',
        'ใช้งานห้องแชทและห้องเสียงให้ตรงตามหมวดหมู่ที่เซิร์ฟเวอร์กำหนด',
        'ไม่เปิดเผยข้อมูลส่วนตัวของผู้อื่นก่อนได้รับอนุญาต',
        'หากพบปัญหาสามารถกดเปิดตั๋วติดต่อแอดมินได้ตลอดเวลา',
      ];

  const formattedRules = rulesList.map((r, i) => `**ข้อที่ ${i + 1}.** ${r}`).join('\n\n');
  const footerText = lastUser
    ? `รับทราบกฎแล้ว ${ackCount} ครั้ง • ล่าสุดโดย @${lastUser}`
    : 'กรุณาอ่านและกดปุ่มรับทราบกฎด้านล่างเพื่อร่วมพูดคุยอย่างมีความสุข';

  return {
    embeds: [
      {
        title: '📜 กฎระเบียบประจำเซิร์ฟเวอร์ (Server Rules)',
        description: formattedRules,
        color: 0x5865f2,
        timestamp: new Date().toISOString(),
        footer: { text: footerText },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 3,
            label: `✅ อ่านและยอมรับกฎเซิร์ฟเวอร์ (${ackCount})`,
            custom_id: `rules:ack:${ackCount}`,
          },
        ],
      },
    ],
  };
}

export function buildAnnouncePayload(title, messageRaw, themeKey, invokerName) {
  const theme = ANNOUNCE_THEMES[themeKey] || ANNOUNCE_THEMES.blurple;
  const body = String(messageRaw || '')
    .split('|')
    .map((line) => line.trim())
    .join('\n');

  return {
    embeds: [
      {
        title: `${theme.icon} ${title}`,
        description: body,
        color: theme.color,
        timestamp: new Date().toISOString(),
        footer: { text: `ประกาศโดย @${invokerName}` },
      },
    ],
    allowed_mentions: { parse: [] },
  };
}

export function buildRolePanelResponse(interaction, isSimulation = false) {
  if (!hasAnyPermission(interaction, [PERM_MANAGE_ROLES], isSimulation)) {
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: '⛔ คำสั่ง `/rolepanel` ใช้ได้เฉพาะแอดมินหรือผู้ที่มีสิทธิ์ **Manage Roles** เท่านั้นนะคะ',
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }

  const opts = interaction.data?.options || [];
  const getOpt = (n) => opts.find((o) => o.name === n)?.value;

  const panelTitle = getOpt('title') || '🎭 เลือกรับยศประจำตัว (Self-Roles)';
  const roleIds = [getOpt('role1'), getOpt('role2'), getOpt('role3'), getOpt('role4')].filter(
    Boolean
  );
  const uniqueIds = [...new Set(roleIds)];
  const resolvedRoles = interaction.data?.resolved?.roles || {};

  const rolesInfo = uniqueIds.map((id, idx) => {
    const r = resolvedRoles[id];
    return {
      id,
      name: r?.name || `ยศที่ ${idx + 1}`,
      managed: Boolean(r?.managed),
    };
  });

  const managedRole = rolesInfo.find((r) => r.managed || r.id === interaction.guild_id);
  if (managedRole) {
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `⚠️ ไม่สามารถใช้ยศ **${managedRole.name}** ในแผงกดรับยศได้ค่ะ (เนื่องจากเป็นยศระบบของบอทหรือ @everyone) กรุณาเลือกยศปกติแทนนะคะ`,
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }

  const descLines = [
    'กดปุ่มด้านล่างเพื่อ **รับยศ** ที่คุณต้องการ (หากมียศนั้นอยู่แล้ว กดซ้ำอีกครั้งเพื่อ **ถอดยศ** ออกได้ทันที):',
    '',
    ...rolesInfo.map((r) => `• <@&${r.id}> — **${r.name}**`),
  ];

  return {
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      embeds: [
        {
          title: panelTitle,
          description: descLines.join('\n'),
          color: 0x5865f2,
          timestamp: new Date().toISOString(),
          footer: { text: 'กดปุ่มยศเพื่อรับหรือถอดยศด้วยตัวเองได้ตลอด 24 ชม.' },
        },
      ],
      components: [
        {
          type: 1,
          components: rolesInfo.map((r, i) => ({
            type: 2,
            style: i % 2 === 0 ? 1 : 2,
            label: `🎭 ${r.name.slice(0, 65)}`,
            custom_id: `selfrole:${r.id}`,
          })),
        },
      ],
      allowed_mentions: { parse: [] },
    },
  };
}

export async function handleSelfRoleButton(interaction, roleId, isSimulation = false) {
  if (isSimulation || !interaction.guild_id) {
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `✅ **(จำลอง)** มอบ/สลับยศ \`${roleId}\` ให้คุณเรียบร้อยแล้ว! (ในเซิร์ฟเวอร์ Discord จริง บอทจะเพิ่มหรือถอดยศให้ทันที)`,
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }

  const token = process.env.DISCORD_TOKEN?.trim();
  const userId = interaction.member?.user?.id || interaction.user?.id;
  if (!token || !userId) {
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: '⚠️ ยังไม่ได้ตั้งค่า `DISCORD_TOKEN` บนเซิร์ฟเวอร์ จึงยังไม่สามารถจัดการยศได้ค่ะ',
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }

  const currentRoles = Array.isArray(interaction.member?.roles) ? interaction.member.roles : [];
  const alreadyHasRole = currentRoles.includes(roleId);
  const method = alreadyHasRole ? 'DELETE' : 'PUT';

  try {
    const res = await fetch(
      `${DISCORD_API}/guilds/${interaction.guild_id}/members/${userId}/roles/${roleId}`,
      {
        method,
        headers: {
          Authorization: `Bot ${token}`,
          'X-Audit-Log-Reason': 'Self-Role Button Toggle',
        },
        signal: AbortSignal.timeout(2400),
      }
    );

    if (res.ok) {
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: alreadyHasRole
            ? `🗑️ ถอดยศ <@&${roleId}> ออกจากโปรไฟล์ของคุณเรียบร้อยแล้วค่ะ!`
            : `✅ มอบยศ <@&${roleId}> ให้คุณเรียบร้อยแล้วค่ะ! 🎉`,
          flags: InteractionResponseFlags.EPHEMERAL,
          allowed_mentions: { parse: [] },
        },
      };
    }

    if (res.status === 403) {
      return {
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: [
            `⚠️ **หนูยังไม่มีสิทธิ์จัดการยศ <@&${roleId}> ค่ะ!**`,
            'วิธีตั้งค่าง่ายๆ สำหรับแอดมินเซิร์ฟเวอร์:',
            '1. ไปที่ **ตั้งค่าเซิร์ฟเวอร์ (Server Settings) → บทบาท (Roles)**',
            '2. เปิดสิทธิ์ **จัดการบทบาท (Manage Roles)** ให้ยศของบอท',
            '3. **ลากยศของบอทให้อยู่ตำแหน่งสูงกว่า** ยศที่ต้องการแจก แล้วกดบันทึกได้เลยนะคะ!',
          ].join('\n'),
          flags: InteractionResponseFlags.EPHEMERAL,
          allowed_mentions: { parse: [] },
        },
      };
    }

    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: `❌ ไม่สามารถอัปเดตยศได้ในขณะนี้ค่ะ (HTTP ${res.status})`,
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  } catch {
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: '❌ การเชื่อมต่อ Discord API ขัดข้องชั่วคราว กรุณาลองกดใหม่อีกครั้งนะคะ',
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }
}

export function buildTicketPanelResponse(interaction, isSimulation = false) {
  if (!hasAnyPermission(interaction, [PERM_MANAGE_MESSAGES, PERM_MANAGE_ROLES], isSimulation)) {
    return {
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: '⛔ คำสั่ง `/ticketpanel` ใช้ได้เฉพาะทีมงานหรือผู้ดูแลเซิร์ฟเวอร์เท่านั้นนะคะ',
        flags: InteractionResponseFlags.EPHEMERAL,
      },
    };
  }

  const opts = interaction.data?.options || [];
  const title =
    opts.find((o) => o.name === 'title')?.value || '🎫 ศูนย์ช่วยเหลือ & ติดต่อแอดมิน (Support Ticket)';
  const desc =
    opts.find((o) => o.name === 'description')?.value ||
    'หากพบปัญหาการใช้งาน ต้องการสอบถามข้อมูล หรือแจ้งเรื่องด่วนถึงทีมงาน กดปุ่มด้านล่างเพื่อกรอกแบบฟอร์มเปิดตั๋วได้เลยนะคะ!';

  return {
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      embeds: [
        {
          title,
          description: desc,
          color: 0x2ecc71,
          timestamp: new Date().toISOString(),
          footer: { text: 'ระบบตั๋วอัตโนมัติ • กดปุ่มด้านล่างเพื่อกรอกรายละเอียด' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 3,
              label: '🎫 เปิดตั๋วติดต่อแอดมิน',
              custom_id: 'ticket:open',
            },
          ],
        },
      ],
    },
  };
}

export function buildTicketModalResponse() {
  return {
    type: InteractionResponseType.MODAL,
    data: {
      custom_id: 'ticket:submit',
      title: '🎫 เปิดตั๋วติดต่อแอดมิน',
      components: [
        {
          type: 1,
          components: [
            {
              type: 4, // TEXT_INPUT
              custom_id: 'ticket_subject',
              label: 'หัวข้อเรื่องที่ต้องการแจ้ง',
              style: 1, // Short
              min_length: 2,
              max_length: 100,
              placeholder: 'เช่น สอบถามเรื่องยศ / แจ้งปัญหา / รายงานพฤติกรรม',
              required: true,
            },
          ],
        },
        {
          type: 1,
          components: [
            {
              type: 4,
              custom_id: 'ticket_detail',
              label: 'รายละเอียดเพิ่มเติม',
              style: 2, // Paragraph
              min_length: 4,
              max_length: 1000,
              placeholder: 'อธิบายรายละเอียดเพื่อให้ทีมงานตรวจสอบและช่วยเหลือได้ไวขึ้น...',
              required: true,
            },
          ],
        },
      ],
    },
  };
}

export async function handleTicketModalSubmit(interaction, invokerName, isSimulation = false) {
  const fields = extractModalFields(interaction);
  const subject = fields.ticket_subject || 'ติดต่อทีมงาน';
  const detail = fields.ticket_detail || '-';
  const userId = interaction.member?.user?.id || interaction.user?.id || '0';
  const ticketCode = String(Date.now()).slice(-4);

  const ticketCardPayload = {
    embeds: [
      {
        title: `🎫 ตั๋วหมายเลข #${ticketCode} — ${subject}`,
        description: `**ผู้เปิดตั๋ว:** <@${userId}> (@${invokerName})\n**สถานะ:** 🟢 รอทีมงานตรวจสอบ\n\n**📝 รายละเอียด:**\n${detail}`,
        color: 0x2ecc71,
        timestamp: new Date().toISOString(),
        footer: { text: 'เมื่อดำเนินการเสร็จสิ้น กดปุ่ม "ปิดตั๋ว" ด้านล่างได้เลย' },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 4,
            label: '🔒 ปิดตั๋ว / ดำเนินการเสร็จสิ้น',
            custom_id: `ticket:close:${ticketCode}`,
          },
        ],
      },
    ],
  };

  // ใน Discord จริง พยายามสร้างห้อง Thread ส่วนตัวสำหรับตั๋วใบนี้ก่อน!
  const token = process.env.DISCORD_TOKEN?.trim();
  if (!isSimulation && token && interaction.channel_id) {
    try {
      // ลองสร้าง Private Thread (type 12) หากไม่สำเร็จลอง Public Thread (type 11)
      for (const threadType of [12, 11]) {
        const threadRes = await fetch(
          `${DISCORD_API}/channels/${interaction.channel_id}/threads`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bot ${token}`,
            },
            body: JSON.stringify({
              name: `🎫-ticket-${ticketCode}-${invokerName}`.slice(0, 90),
              auto_archive_duration: 1440,
              type: threadType,
              invitable: false,
            }),
            signal: AbortSignal.timeout(1800),
          }
        );

        if (threadRes.ok) {
          const thread = await threadRes.json();
          await fetch(`${DISCORD_API}/channels/${thread.id}/messages`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bot ${token}`,
            },
            body: JSON.stringify({
              content: `👋 สวัสดีค่ะ <@${userId}>! ตั๋วของคุณถูกสร้างเรียบร้อยแล้ว ทีมงานจะรีบเข้ามาตอบกลับในห้องนี้นะคะ`,
              ...ticketCardPayload,
            }),
            signal: AbortSignal.timeout(1800),
          });

          return {
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `✅ เปิดตั๋ว **#${ticketCode}** เรียบร้อยแล้วค่ะ! คลิกเข้าไปพูดคุยกับแอดมินได้ที่ห้อง <#${thread.id}> เลยนะคะ`,
              flags: InteractionResponseFlags.EPHEMERAL,
            },
          };
        }
      }
    } catch {
      // Fallback ส่งการ์ดตั๋วโดยตรงด้านล่าง
    }
  }

  return {
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: ticketCardPayload,
  };
}

export function buildFeedbackModalResponse() {
  return {
    type: InteractionResponseType.MODAL,
    data: {
      custom_id: 'feedback:submit',
      title: '📝 ส่งข้อเสนอแนะ / ไอเดียถึงเซิร์ฟเวอร์',
      components: [
        {
          type: 1,
          components: [
            {
              type: 4,
              custom_id: 'fb_topic',
              label: 'หัวข้อไอเดียหรือข้อเสนอแนะ',
              style: 1,
              min_length: 2,
              max_length: 100,
              placeholder: 'เช่น อยากให้จัดกิจกรรมแข่งเกมวันเสาร์!',
              required: true,
            },
          ],
        },
        {
          type: 1,
          components: [
            {
              type: 4,
              custom_id: 'fb_content',
              label: 'รายละเอียด',
              style: 2,
              min_length: 3,
              max_length: 1000,
              placeholder: 'เล่าไอเดียหรือข้อเสนอแนะของคุณได้เลย...',
              required: true,
            },
          ],
        },
      ],
    },
  };
}

export function buildFeedbackCardPayload(topic, content, authorName, upCount = 0) {
  return {
    embeds: [
      {
        title: `💡 ข้อเสนอแนะ: ${topic}`,
        description: content,
        color: 0xf1c40f,
        timestamp: new Date().toISOString(),
        footer: { text: `เสนอโดย @${authorName} • กดปุ่มเห็นด้วยเพื่อให้กำลังใจไอเดียนี้!` },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 1,
            label: `👍 เห็นด้วยกับไอเดียนี้ (${upCount})`,
            custom_id: `feedback:upvote:${upCount}`,
          },
        ],
      },
    ],
  };
}

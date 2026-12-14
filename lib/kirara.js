import { COMMANDS } from './commands.js';

/**
 * 🌸 Kirara AI Suite (Ported for Serverless Discord Bot on Vercel)
 * 1. ระบบปั้นนิสัยตัวละครเองอิสระ (Custom Persona DIY Studio / 人设调教)
 * 2. ระบบค่าความสนิทสนม 6 ระดับ (Affection & Relationship System / 好感度系统)
 * 3. ระบบผจญภัยเนื้อเรื่องโต้ตอบกับ AI (Immersive RPG / 沉浸式RPG)
 * 4. ระบบซิงค์คำสั่ง Slash Commands ใหม่เข้าเซิร์ฟเวอร์ในคลิกเดียว
 */

const customPersonaMap = new Map(); // userId -> { name, callUserAs, traits, updatedAt }
const affectionMap = new Map(); // userId -> { points, chatCount, patCount, giftCount, lastBonusAt }
const rpgSessionMap = new Map(); // `${channelId}:${userId}` -> { worldKey, turn, hp, gold, history, choices }

export const AFFECTION_TIERS = [
  {
    level: 1,
    minPoints: 0,
    maxPoints: 20,
    title: '🌱 Lv.1 คนเพิ่งรู้จัก',
    moodHint: 'พูดคุยอย่างสุภาพ น่ารัก เป็นมิตรแบบคนที่เพิ่งทำความรู้จักกันใหม่ๆ',
    color: 0x95a5a6,
  },
  {
    level: 2,
    minPoints: 20,
    maxPoints: 50,
    title: '🌼 Lv.2 เพื่อนคุยถูกคอ',
    moodHint: 'เริ่มคุ้นเคยกันมากขึ้น พูดคุยผ่อนคลาย สดใส กล้าหยอกเล่นเล็กน้อยอย่างเป็นธรรมชาติ',
    color: 0x57f287,
  },
  {
    level: 3,
    minPoints: 50,
    maxPoints: 100,
    title: '🌸 Lv.3 เพื่อนสนิทคนพิเศษ',
    moodHint: 'สนิทสนมกันมาก เป็นห่วงเป็นใย คอยเชียร์อัปและใส่ใจความรู้สึกของอีกฝ่ายเป็นพิเศษ',
    color: 0xff9ff3,
  },
  {
    level: 4,
    minPoints: 100,
    maxPoints: 200,
    title: '💕 Lv.4 คนรู้ใจข้างกาย',
    moodHint: 'ผูกพันอบอุ่นมาก พูดจาขี้อ้อนอ่อนโยน ดีใจทุกครั้งที่ได้ทักทายและคุยกัน',
    color: 0xff7eb6,
  },
  {
    level: 5,
    minPoints: 200,
    maxPoints: 400,
    title: '💖 Lv.5 คู่หูคนสำคัญของหัวใจ',
    moodHint: 'สนิทลึกซึ้งระดับคนสำคัญที่สุด คอยดูแลเอาใจใส่ด้วยความรักและความอบอุ่นเต็มร้อย',
    color: 0xf368e0,
  },
  {
    level: 6,
    minPoints: 400,
    maxPoints: null,
    title: '👑💍 Lv.6 พรหมลิขิตหนึ่งเดียวในใจ',
    moodHint: 'ผูกพันสูงสุดในฐานะคนพิเศษอันดับหนึ่งในใจ อ่อนโยน ขี้อ้อน และซื่อสัตย์ต่ออีกฝ่ายที่สุด',
    color: 0xfeca57,
  },
];

export const RPG_WORLDS = {
  isekai: {
    key: 'isekai',
    name: '🗡️ ต่างโลกแฟนตาซี & กิลด์นักผจญภัย',
    shortLabel: '🗡️ ต่างโลกแฟนตาซี',
    color: 0x9b59b6,
    openingContext:
      'โลกแฟนตาซีแห่งเอลโดเรีย ผู้เล่นเพิ่งตื่นขึ้นหน้ากิลด์นักผจญภัยเมืองหลวง โดยมี "คิราระ" สาวน้อยนักเวทหูแมวผู้ร่าเริงยืนยื่นมือมาทักทายชวนตั้งปาร์ตี้ทำเควสต์แรก',
  },
  academy: {
    key: 'academy',
    name: '🌸 โรงเรียนเวทมนตร์ & ชมรมปริศนา',
    shortLabel: '🌸 โรงเรียนเวทมนตร์',
    color: 0xff7eb6,
    openingContext:
      'สถาบันเวทมนตร์เซเลสเทียยามเย็นหลังเลิกเรียน ผู้เล่นบังเอิญเปิดประตูเข้าไปในห้องชมรมดาราศาสตร์เก่าแก่ และพบกับรุ่นพี่สาวจอมเวทผู้กุมความลับของคัมภีร์โบราณ',
  },
  cyberpunk: {
    key: 'cyberpunk',
    name: '🌆 มหานครนีออนไซเบอร์พังก์ 2099',
    shortLabel: '🌆 ไซเบอร์พังก์ 2099',
    color: 0x00d2d3,
    openingContext:
      'มหานครนีโอ-บางกอก ปี 2099 ท่ามกลางสายฝนและแสงไฟนีออน แฮกเกอร์สาวคู่หูติดต่อเข้ามาทางโฮโลแกรมเรื่องชิปข้อมูลลับระดับสูงที่เพิ่งตกมาอยู่ในมือของผู้เล่น',
  },
  cafe: {
    key: 'cafe',
    name: '☕ คาเฟ่ลับยามเที่ยงคืนกับเมดสาว',
    shortLabel: '☕ คาเฟ่เมดเที่ยงคืน',
    color: 0xfeca57,
    openingContext:
      'คาเฟ่ลึกลับ "Moonlight Kirara" ที่จะเปิดประตูเฉพาะเที่ยงคืนในตรอกซากุระ เมดสาวประจำร้านต้อนรับคุณด้วยรอยยิ้มอบอุ่นพร้อมเมนูเครื่องดื่มวิเศษที่เปลี่ยนโชคชะตาได้',
  },
};

// ==================== 1. Custom Persona Studio (人设调教) ====================

export function getCustomPersona(userId) {
  return customPersonaMap.get(String(userId)) || null;
}

export function setCustomPersona(userId, { name, callUserAs, traits }) {
  const cleanName = String(name || 'คิราระ').trim().slice(0, 40) || 'คิราระ';
  const cleanCallUser = String(callUserAs || '').trim().slice(0, 40);
  const cleanTraits =
    String(traits || 'สาวน้อยน่ารัก สดใส ขี้อ้อน ชอบชวนคุยและให้กำลังใจ').trim().slice(0, 500) ||
    'สาวน้อยน่ารัก สดใส ขี้อ้อน ชอบชวนคุยและให้กำลังใจ';

  const record = {
    key: 'custom',
    name: `🎨 ${cleanName} (ปั้นนิสัยเอง)`,
    characterName: cleanName,
    callUserAs: cleanCallUser,
    traits: cleanTraits,
    shortLabel: `🎨 ${cleanName.slice(0, 18)}`,
    color: 0xff6bcb,
    updatedAt: Date.now(),
  };

  customPersonaMap.set(String(userId), record);
  return record;
}

export function clearCustomPersona(userId) {
  customPersonaMap.delete(String(userId));
}

export function buildCustomPersonaSystemPrompt(userId, invokerName = 'เพื่อน') {
  const custom = getCustomPersona(userId);
  if (!custom) return null;

  const userTitle = custom.callUserAs || invokerName;
  return [
    `คุณกำลังสวมบทบาทเป็นตัวละครผู้หญิงชื่อ "${custom.characterName}" (เพศหญิง 100%)`,
    `คำที่ใช้เรียกคู่สนทนาเสมอ: "${userTitle}"`,
    `นิสัย บทบาท และสไตล์การพูดของคุณ: ${custom.traits}`,
    'กฎเหล็ก: สวมบทบาทอย่างเป็นธรรมชาติสมจริงตามนิสัยข้างต้น เป็นผู้หญิง 100% ใช้คำลงท้ายผู้หญิง เช่น "ค่ะ", "คะ", "นะคะ" (หรือคำลงท้ายผู้หญิงตามคาแรกเตอร์) ห้ามหลุดพูดคำว่า "ครับ" หรือแทนตัวเองว่า "ผม" เด็ดขาด!',
  ].join('\n');
}

export function buildCustomPersonaModal(userId) {
  const existing = getCustomPersona(userId);

  return {
    type: 9, // MODAL
    data: {
      custom_id: 'kirara:persona_modal_submit',
      title: '🎨 ปั้นนิสัยตัวละคร AI ของคุณเองค่ะ',
      components: [
        {
          type: 1,
          components: [
            {
              type: 4,
              custom_id: 'cp_name',
              label: 'ชื่อตัวละครสาว AI ที่ต้องการ',
              style: 1, // SHORT
              min_length: 1,
              max_length: 40,
              placeholder: 'เช่น มาฮิ, คิราระ, เรม, รุ่นพี่ซากุระ',
              value: existing?.characterName || undefined,
              required: true,
            },
          ],
        },
        {
          type: 1,
          components: [
            {
              type: 4,
              custom_id: 'cp_call_user',
              label: 'อยากให้น้องเรียกคุณว่าอะไรคะ?',
              style: 1, // SHORT
              min_length: 1,
              max_length: 40,
              placeholder: 'เช่น นายท่าน, พี่จ๋า, คุณหนู, ที่รัก หรือชื่อเล่นคุณ',
              value: existing?.callUserAs || undefined,
              required: false,
            },
          ],
        },
        {
          type: 1,
          components: [
            {
              type: 4,
              custom_id: 'cp_traits',
              label: 'นิสัย บทบาท และสไตล์การพูดของน้อง',
              style: 2, // PARAGRAPH
              min_length: 4,
              max_length: 500,
              placeholder:
                'เช่น เมดสาวซึนเดเระ ปากแข็งนิดๆ แต่ขี้เป็นห่วงมาก ชอบทำขนมหวานและคอยให้กำลังใจเวลาเหนื่อย...',
              value: existing?.traits || undefined,
              required: true,
            },
          ],
        },
      ],
    },
  };
}

// ==================== 2. Affection & Relationship System (好感度系统) ====================

export function getAffectionTierByPoints(points = 0) {
  let matched = AFFECTION_TIERS[0];
  for (const tier of AFFECTION_TIERS) {
    if (points >= tier.minPoints) {
      matched = tier;
    }
  }
  return matched;
}

export function getAffectionState(userId) {
  const key = String(userId || '0');
  if (!affectionMap.has(key)) {
    affectionMap.set(key, {
      points: 5,
      chatCount: 0,
      patCount: 0,
      giftCount: 0,
      lastBonusAt: 0,
    });
  }
  const state = affectionMap.get(key);
  const tier = getAffectionTierByPoints(state.points);
  return { ...state, tier };
}

export function addAffectionFromChat(userId, pointsDelta = 3) {
  const key = String(userId || '0');
  const prev = getAffectionState(key);
  const nextPoints = prev.points + Math.max(1, pointsDelta);
  const updated = {
    points: nextPoints,
    chatCount: prev.chatCount + 1,
    patCount: prev.patCount,
    giftCount: prev.giftCount,
    lastBonusAt: prev.lastBonusAt,
  };
  affectionMap.set(key, updated);
  const nextTier = getAffectionTierByPoints(nextPoints);
  return {
    ...updated,
    tier: nextTier,
    leveledUp: nextTier.level > prev.tier.level,
  };
}

export function buildAffectionPromptHint(userId, invokerName = 'เพื่อน') {
  const { points, chatCount, tier } = getAffectionState(userId);
  if (chatCount === 0 && points <= 5) {
    return `ผู้ที่คุยด้วยชื่อ "${invokerName}" (${tier.title}: ${tier.moodHint})`;
  }
  return `ความสัมพันธ์ปัจจุบันกับ "${invokerName}": ${tier.title} (คะแนนความสนิท ${points} แต้ม, คุยกันมาแล้ว ${chatCount} ครั้ง) — ${tier.moodHint}`;
}

function buildHeartProgressBar(points, tier) {
  if (tier.maxPoints === null) {
    return { bar: '💖'.repeat(10), progressText: `${points} แต้ม (ระดับสูงสุด MAX! ✨)` };
  }
  const span = Math.max(1, tier.maxPoints - tier.minPoints);
  const gained = Math.max(0, points - tier.minPoints);
  const ratio = Math.min(1, gained / span);
  const filled = Math.round(ratio * 10);
  const bar = '🩷'.repeat(filled) + '🤍'.repeat(10 - filled);
  const remaining = Math.max(0, tier.maxPoints - points);
  return {
    bar,
    progressText: `**${points} / ${tier.maxPoints}** แต้ม *(อีก ${remaining} แต้มเลื่อนขั้นถัดไปค่ะ!)*`,
  };
}

export function buildAffectionCardPayload({
  userId,
  invokerName,
  personaName = '✨ ผู้ช่วยสาว AI',
  activePersonaKey = 'astr',
  reactionText = null,
}) {
  const state = getAffectionState(userId);
  const { bar, progressText } = buildHeartProgressBar(state.points, state.tier);

  const descLines = [];
  if (reactionText) {
    descLines.push(`💬 *"${reactionText}"*`, '');
  }
  descLines.push(
    `👤 **คู่หูของคุณ:** @${invokerName}`,
    `🎭 **บุคลิกน้องปัจจุบัน:** **${personaName}**`,
    `💗 **ระดับความสัมพันธ์:** **${state.tier.title}**`,
    '',
    `${bar}`,
    `📈 **ค่าความสนิทสะสม:** ${progressText}`,
    '',
    `📊 **สถิติความทรงจำร่วมกัน:** คุยแชท **${state.chatCount}** ครั้ง • ลูบหัว **${state.patCount}** ครั้ง • ให้ขนม **${state.giftCount}** ชิ้น`
  );

  return {
    embeds: [
      {
        title: '💕 สมุดบันทึกค่าความสนิทสนม (Kirara Affection)',
        description: descLines.join('\n'),
        color: state.tier.color,
        timestamp: new Date().toISOString(),
        footer: {
          text: 'ยิ่งคุยด้วยกันบ่อยๆ หรือกดลูบหัว/ให้ขนม น้องจะยิ่งพูดจาอ้อนและสนิทกับคุณมากขึ้นนะคะ ✨',
        },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 1,
            label: '🌸 ลูบหัวเบาๆ (+5 💕)',
            custom_id: 'kirara:affection:headpat',
          },
          {
            type: 2,
            style: 3,
            label: '🍰 ป้อนเค้กสตรอว์เบอร์รี (+8 💕)',
            custom_id: 'kirara:affection:cake',
          },
          {
            type: 2,
            style: 2,
            label: '💬 พิมพ์ชวนคุยต่อ',
            custom_id: `ai:followup:${activePersonaKey}`,
          },
        ],
      },
    ],
  };
}

export async function performAffectionInteraction({
  userId,
  invokerName,
  actionType,
  personaName,
  personaSystemPrompt,
  activePersonaKey,
  callLlmCompletionFn,
  overrideConfig = null,
}) {
  const key = String(userId || '0');
  const prev = getAffectionState(key);
  const now = Date.now();
  const isCooldown = now - (prev.lastBonusAt || 0) < 6000;

  const bonus = isCooldown ? 1 : actionType === 'cake' ? 8 : 5;
  const updated = {
    points: prev.points + bonus,
    chatCount: prev.chatCount,
    patCount: prev.patCount + (actionType === 'headpat' ? 1 : 0),
    giftCount: prev.giftCount + (actionType === 'cake' ? 1 : 0),
    lastBonusAt: now,
  };
  affectionMap.set(key, updated);
  const newTier = getAffectionTierByPoints(updated.points);

  const actionDesc =
    actionType === 'cake'
      ? `${invokerName} ยื่นเค้กสตรอว์เบอร์รีชิ้นโตแสนอร่อยป้อนให้คุณด้วยรอยยิ้มอบอุ่น`
      : `${invokerName} ยื่นมือมาลูบหัวคุณเบาๆ อย่างเอ็นดูและอ่อนโยน`;

  let reactionText = '';
  try {
    const completion = await callLlmCompletionFn({
      overrideConfig,
      timeoutMs: 8000,
      messages: [
        {
          role: 'system',
          content: `${personaSystemPrompt}\n${buildAffectionPromptHint(
            key,
            invokerName
          )}\nตอบรับการกระทำต่อไปนี้สั้นๆ 1-2 ประโยคอย่างน่ารักสมบทบาทผู้หญิง 100% (ลงท้าย ค่ะ/คะ/นะคะ ห้ามใช้ ครับ/ผม เด็ดขาด ไม่ต้องใส่เครื่องหมายคำพูดครอบ)`,
        },
        { role: 'user', content: `(${actionDesc})` },
      ],
    });
    reactionText = String(completion?.text || '')
      .replace(/^["“”]+|["“”]+$/g, '')
      .trim()
      .slice(0, 260);
  } catch {
    reactionText = '';
  }

  if (!reactionText) {
    reactionText =
      actionType === 'cake'
        ? `งั่มๆ~ เค้กสตรอว์เบอร์รีอร่อยมากๆ เลยค่ะ ขอบคุณนะคะคุณ ${invokerName}! 🍰💕`
        : `ฮื้ออ~ โดนลูบหัวแบบนี้เขินจังเลยค่ะ แต่อบอุ่นมากๆ เลยนะคะ 🌸✨`;
  }

  if (newTier.level > prev.tier.level) {
    reactionText += ` (🎉 เลื่อนระดับความสนิทเป็น ${newTier.title} แล้วค่ะ!)`;
  }

  return buildAffectionCardPayload({
    userId: key,
    invokerName,
    personaName,
    activePersonaKey,
    reactionText,
  });
}

// ==================== 3. Immersive AI RPG Engine (沉浸式RPG) ====================

function getRpgSessionKey(channelId, userId) {
  return `${channelId || 'dm'}:${userId || '0'}`;
}

function parseRpgSceneAndChoices(rawText) {
  const cleaned = String(rawText || '').trim();
  const choiceRegex = /(?:^|\n)\s*(?:\[?([123])\]?[.)\]:：-]|([123])️⃣)\s*(.+)/g;
  const extracted = [];
  let match;
  while ((match = choiceRegex.exec(cleaned)) !== null) {
    const label = match[3].replace(/^\*+|\*+$/g, '').trim();
    if (label && extracted.length < 3) {
      extracted.push(label);
    }
  }

  let storyOnly = cleaned
    .replace(/(?:^|\n)\s*(?:ทางเลือก|ตัวเลือก|สิ่งที่คุณทำได้).*$/im, '')
    .replace(/(?:^|\n)\s*(?:\[?[123]\]?[.)\]:：-]|[123]️⃣)\s*.+/g, '')
    .trim();

  if (!storyOnly) {
    storyOnly = cleaned;
  }

  const defaultChoices = [
    'พูดคุยทำความรู้จักและถามรายละเอียดเพิ่ม',
    'สำรวจบริเวณรอบๆ อย่างระมัดระวัง',
    'ตัดสินใจลุยไปข้างหน้าอย่างกล้าหาญ!',
  ];

  const finalChoices = [0, 1, 2].map((i) => extracted[i] || defaultChoices[i]);
  return { story: storyOnly.slice(0, 2800), choices: finalChoices };
}

export function buildRpgCustomActionModal(worldKey = 'isekai') {
  return {
    type: 9, // MODAL
    data: {
      custom_id: `kirara:rpg_custom_submit:${worldKey}`,
      title: '✍️ พิมพ์การกระทำของคุณในเนื้อเรื่องค่ะ',
      components: [
        {
          type: 1,
          components: [
            {
              type: 4,
              custom_id: 'rpg_action',
              label: 'คุณอยากทำอะไรหรือพูดอะไรในฉากนี้คะ?',
              style: 2,
              min_length: 1,
              max_length: 300,
              placeholder: 'เช่น ร่ายเวทแสงส่องดูข้อความลับบนกำแพง / ชวนคิราระไปแวะชิมขนมที่ตลาดก่อน...',
              required: true,
            },
          ],
        },
      ],
    },
  };
}

export async function runKiraraRpgTurn({
  userId,
  channelId,
  invokerName,
  worldKey = 'isekai',
  choiceIndex = null,
  customAction = null,
  reset = false,
  callLlmCompletionFn,
  overrideConfig = null,
}) {
  const sKey = getRpgSessionKey(channelId, userId);
  let session = rpgSessionMap.get(sKey);

  if (reset || !session || (worldKey && session.worldKey !== worldKey && choiceIndex === null && !customAction)) {
    const resolvedWorld = RPG_WORLDS[worldKey] ? worldKey : 'isekai';
    session = {
      worldKey: resolvedWorld,
      turn: 0,
      hp: 100,
      gold: 50,
      history: [],
      choices: [],
    };
  }

  const world = RPG_WORLDS[session.worldKey] || RPG_WORLDS.isekai;
  let playerActionText = null;

  if (customAction) {
    playerActionText = String(customAction).trim().slice(0, 300);
  } else if (choiceIndex !== null && session.choices[choiceIndex]) {
    playerActionText = session.choices[choiceIndex];
  }

  session.turn += 1;
  if (session.turn > 1) {
    session.gold += Math.floor(Math.random() * 12) + 5;
  }

  const systemPrompt = [
    `คุณคือ Game Master สาวนักเล่าเรื่องแนว Interactive Light Novel / RPG ภาษาไทย (เพศหญิง 100% ใช้คำลงท้ายบรรยายสุภาพนุ่มนวล เช่น ค่ะ/คะ/นะคะ ห้ามใช้คำว่า ครับ/ผม เด็ดขาด)`,
    `ฉากของโลกใบนี้: ${world.name} — ${world.openingContext}`,
    `ตัวเอกคือ "${invokerName}" (HP: ${session.hp}/100, เหรียญทอง: ${session.gold} G, เทิร์นที่ ${session.turn})`,
    'รูปแบบการตอบกลับที่ต้องทำตามเป๊ะๆ:',
    '1. เล่าฉากเหตุการณ์และบทสนทนาของตัวละครสาวในเรื่องอย่างน่าตื่นเต้น มีชีวิตชีวา กระชับอ่านสนุก (ประมาณ 4-7 บรรทัด)',
    '2. ปิดท้ายด้วยตัวเลือกการกระทำ 3 ข้อสั้นๆ บรรทัดละข้อ ในรูปแบบ:',
    '[1] ตัวเลือกที่หนึ่ง (สั้นกระชับไม่เกิน 55 ตัวอักษร)',
    '[2] ตัวเลือกที่สอง (สั้นกระชับไม่เกิน 55 ตัวอักษร)',
    '[3] ตัวเลือกที่สาม (สั้นกระชับไม่เกิน 55 ตัวอักษร)',
  ].join('\n');

  const userTurnPrompt =
    session.turn === 1 || !playerActionText
      ? `เริ่มเปิดฉากแรกของการผจญภัยให้ "${invokerName}" ได้เลยค่ะ!`
      : `การตัดสินใจของ "${invokerName}": ${playerActionText}`;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...session.history.slice(-6),
    { role: 'user', content: userTurnPrompt },
  ];

  const completion = await callLlmCompletionFn({ messages, overrideConfig });
  const { story, choices } = parseRpgSceneAndChoices(completion.text);

  session.choices = choices;
  session.history = [
    ...session.history,
    { role: 'user', content: userTurnPrompt },
    { role: 'assistant', content: story.slice(0, 800) },
  ].slice(-8);
  rpgSessionMap.set(sKey, session);

  const choiceSummary = choices
    .map((c, idx) => `**${idx + 1}️⃣** ${c}`)
    .join('\n');

  return {
    embeds: [
      {
        title: `${world.name} • ฉากที่ ${session.turn}`,
        description: [
          playerActionText ? `> 🎯 **การกระทำของ @${invokerName}:** *${playerActionText}*\n` : '',
          story,
          '',
          '━━━━━━━━━━━━━━━━━━━━━━',
          '🧭 **เลือกเส้นทางต่อไปของคุณได้เลยค่ะ:**',
          choiceSummary,
        ]
          .filter(Boolean)
          .join('\n'),
        color: world.color,
        fields: [
          {
            name: '📊 สถานะนักผจญภัย',
            value: `❤️ HP: **${session.hp}/100** • 🪙 ทอง: **${session.gold} G** • 🎬 ฉากที่ **${session.turn}**`,
            inline: false,
          },
        ],
        timestamp: new Date().toISOString(),
        footer: {
          text: `Kirara Immersive RPG • กดปุ่ม 1-3 หรือพิมพ์การกระทำเองได้อย่างอิสระค่ะ!`,
        },
      },
    ],
    components: [
      {
        type: 1,
        components: choices.map((c, idx) => ({
          type: 2,
          style: idx === 0 ? 1 : idx === 1 ? 3 : 2,
          label: `${idx + 1}️⃣ ${c.slice(0, 65)}`,
          custom_id: `kirara:rpg_step:${session.worldKey}:${idx}`,
        })),
      },
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 2,
            label: '✍️ พิมพ์การกระทำเองอิสระ',
            custom_id: `kirara:rpg_custom:${session.worldKey}`,
          },
          {
            type: 2,
            style: 4,
            label: '🔄 เริ่มเนื้อเรื่องใหม่',
            custom_id: `kirara:rpg_reset:${session.worldKey}`,
          },
        ],
      },
    ],
  };
}

// ==================== 4. One-Click Discord Slash Command Sync ====================

export async function syncDiscordCommandsLive(guildId = null) {
  const appId = process.env.DISCORD_APPLICATION_ID?.trim();
  const token = process.env.DISCORD_TOKEN?.trim();

  if (!appId || !token) {
    return {
      ok: false,
      message: '⚠️ ยังไม่ได้ตั้งค่า `DISCORD_APPLICATION_ID` หรือ `DISCORD_TOKEN` บนเซิร์ฟเวอร์ค่ะ',
    };
  }

  const results = [];

  // 1. ซิงค์ระดับเซิร์ฟเวอร์ปัจจุบันก่อน (เห็นคำสั่งใหม่ในเมนู / ทันทีใน 1 วินาที!)
  if (guildId && /^\d{16,22}$/.test(String(guildId))) {
    try {
      const guildRes = await fetch(
        `https://discord.com/api/v10/applications/${appId}/guilds/${guildId}/commands`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bot ${token}`,
          },
          body: JSON.stringify(COMMANDS),
          signal: AbortSignal.timeout(9000),
        }
      );
      if (guildRes.ok) {
        const arr = await guildRes.json();
        results.push(`เซิร์ฟเวอร์นี้ (${arr.length} คำสั่ง — ใช้ได้ทันที!)`);
      }
    } catch {
      // ignore guild sync failure and fall back to global
    }
  }

  // 2. ซิงค์ระดับ Global ควบคู่ไปด้วย
  try {
    const globalRes = await fetch(
      `https://discord.com/api/v10/applications/${appId}/commands`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bot ${token}`,
        },
        body: JSON.stringify(COMMANDS),
        signal: AbortSignal.timeout(9000),
      }
    );
    if (globalRes.ok) {
      const arr = await globalRes.json();
      results.push(`Global (${arr.length} คำสั่ง)`);
    } else if (results.length === 0) {
      const txt = await globalRes.text().catch(() => '');
      return {
        ok: false,
        message: `⚠️ Discord API ปฏิเสธการซิงค์คำสั่ง (HTTP ${globalRes.status}): \`${txt.slice(0, 120)}\``,
      };
    }
  } catch (err) {
    if (results.length === 0) {
      return {
        ok: false,
        message: `⚠️ ซิงค์คำสั่งไม่สำเร็จค่ะ: \`${String(err?.message || err).slice(0, 120)}\``,
      };
    }
  }

  return {
    ok: true,
    count: COMMANDS.length,
    message: [
      `✅ **ซิงค์คำสั่งใหม่ทั้งหมด ${COMMANDS.length} คำสั่งเข้าระบบ Discord สำเร็จแล้วค่ะ!** (${results.join(' + ')})`,
      '',
      '🎵 **หมวดบอทเพลงสไตล์ Kanopi (Spotify & YouTube):**',
      '• `/setup_music` — สร้างห้องส่งลิงก์เพลง `#╭・🎵・ขอเพลง` + ห้องเสียง `『🎧』・ห้องฟังเพลง` อัตโนมัติ',
      '• `/play [ลิงก์หรือชื่อเพลง]` — เล่นเพลงจากลิงก์ **Spotify** หรือ **YouTube**',
      '• `/music_panel` — เรียกหน้าจอเครื่องเล่นเพลง + ปุ่มวางลิงก์ขอเพลง',
      '',
      '🌸 **หมวด Kirara AI:** `/custom_persona` • `/affection` • `/rpg`',
    ].join('\n'),
  };
}

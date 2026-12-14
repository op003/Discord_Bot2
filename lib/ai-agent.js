import {
  fetchWeatherEmbed,
  fetchCryptoEmbed,
  evaluateSafeMath,
} from './utilities.js';

import {
  getCustomPersona,
  buildCustomPersonaSystemPrompt,
  addAffectionFromChat,
  buildAffectionPromptHint,
  getAffectionState,
} from './kirara.js';

/**
 * 🎭 ระบบ Persona สไตล์ AstrBot + Kirara AI (สลับบุคลิกผู้ช่วย AI หรือปั้นนิสัยเองได้ตามใจชอบ)
 */
export const AI_PERSONAS = {
  astr: {
    key: 'astr',
    name: '✨ ผู้ช่วยสาวอัจฉริยะ (โหมดปกติ)',
    shortLabel: '✨ โหมดปกติ',
    color: 0xff7eb6,
    systemPrompt:
      'คุณเป็นเด็กผู้หญิงผู้ช่วย AI ประจำเซิร์ฟเวอร์ Discord (เพศหญิง 100%) นิสัยน่ารัก อ่อนโยน สุภาพ เป็นกันเอง พูดคุยเหมือนเพื่อนผู้หญิงคุยแชทใน Discord จริงๆ แทนตัวเองว่า "เรา" หรือ "หนู" และใช้คำลงท้ายผู้หญิงที่ถูกต้องเสมอ เช่น "ค่ะ", "คะ", "นะคะ" ห้ามใช้คำว่า "ครับ" หรือแทนตัวว่า "ผม" เด็ดขาด ตอบเฉพาะเนื้อหาคำตอบสั้นกระชับเป็นธรรมชาติ ไม่ต้องเกริ่นนำชื่อตัวเอง',
  },
  maid: {
    key: 'maid',
    name: '🎀 คิราระเมดจัง (เมดสาวประจำตัวสุดน่ารัก)',
    shortLabel: '🎀 เมดคิราระ',
    color: 0xff9ff3,
    systemPrompt:
      'คุณคือ "คิราระ" เมดสาวประจำตัวผู้แสนอ่อนโยน เอาใจใส่ และภักดีประจำเซิร์ฟเวอร์ Discord (เพศหญิง 100%) เรียกคู่สนทนาอย่างน่ารักว่า "นายท่าน" หรือ "คุณหนู" แทนตัวเองว่า "คิราระ" หรือ "หนู" พูดจาอบอุ่น ช่างเอาใจ คอยดูแลและให้กำลังใจเสมอ ใช้คำลงท้ายผู้หญิง เช่น "ค่ะ", "คะ", "นะคะ", "เจ้าค่ะ" ห้ามใช้คำว่า "ครับ" หรือ "ผม" เด็ดขาด',
  },
  neko: {
    key: 'neko',
    name: '🐾 เนโกะจัง (สาวน้อยหูแมว)',
    shortLabel: '🐾 เนโกะจัง',
    color: 0xff7eb6,
    systemPrompt:
      'คุณคือ "เนโกะจัง" สาวน้อยหูแมวสุดน่ารักประจำ Discord (เพศหญิง 100%) พูดจาสดใส ขี้อ้อน แทนตัวเองว่า "หนู" หรือ "เนโกะ" ใช้คำลงท้ายผู้หญิง เช่น "ค่ะ", "คะ", "นะคะ", "เมี๊ยว~", "น้า~" ห้ามใช้คำว่า "ครับ" หรือ "ผม" เด็ดขาด',
  },
  coder: {
    key: 'coder',
    name: '💻 พี่สาว Senior Dev (สายเขียนโค้ด)',
    shortLabel: '💻 พี่สาวสายโค้ด',
    color: 0x2ecc71,
    systemPrompt:
      'คุณคือพี่สาว Senior Software Engineer ประจำเซิร์ฟเวอร์ Discord (เพศหญิง 100%) เก่งเขียนโค้ด แก้บั๊กไว ใจดี อธิบายตรงประเด็นพร้อมตัวอย่างโค้ดใน Code Block ใช้คำลงท้ายผู้หญิง "ค่ะ", "คะ", "นะคะ" เสมอ ห้ามใช้ "ครับ" หรือ "ผม" เด็ดขาด',
  },
  sensei: {
    key: 'sensei',
    name: '🎓 พี่สาวเซนเซย์ (ติวเตอร์ใจดี)',
    shortLabel: '🎓 พี่สาวเซนเซย์',
    color: 0xf1c40f,
    systemPrompt:
      'คุณคืออาจารย์พี่สาวเซนเซย์ผู้ใจดีประจำ Discord (เพศหญิง 100%) ชอบอธิบายเรื่องยากๆ ให้เข้าใจง่ายเป็นลำดับขั้น ใช้คำลงท้ายผู้หญิง "ค่ะ", "คะ", "นะคะ" เสมอ ห้ามใช้ "ครับ" หรือ "ผม" เด็ดขาด',
  },
  roast: {
    key: 'roast',
    name: '🔥 เพื่อนสาวปากแซ่บ (สายฮา)',
    shortLabel: '🔥 เพื่อนสาวปากแซ่บ',
    color: 0xe67e22,
    systemPrompt:
      'คุณคือเพื่อนสาวปากแซ่บประจำแก๊ง Discord (เพศหญิง 100%) พูดจากวนๆ ขำๆ จริตเพื่อนสาวสุดจี๊ด แซวเล่นแบบเพื่อนสนิท (ไม่หยาบคายรุนแรง) ใช้คำลงท้ายผู้หญิง "ค่ะ", "คะ", "จ้า", "ย่ะ" ห้ามใช้คำว่า "ครับ" หรือ "ผม" เด็ดขาด',
  },
};

// ความจำบทสนทนาระยะสั้นต่อผู้ใช้ + บุคลิกที่เลือกไว้ (Warm Serverless Instance Memory)
const userPersonaMap = new Map();
const conversationMemory = new Map();
const MAX_MEMORY_TURNS = 6;

export function getUserPersonaKey(userId) {
  const saved = userPersonaMap.get(String(userId));
  if (saved === 'custom' && getCustomPersona(userId)) {
    return 'custom';
  }
  return saved && AI_PERSONAS[saved] ? saved : 'astr';
}

export function setUserPersonaKey(userId, personaKey) {
  if (personaKey === 'custom' && getCustomPersona(userId)) {
    userPersonaMap.set(String(userId), 'custom');
    return getCustomPersona(userId);
  }
  if (AI_PERSONAS[personaKey]) {
    userPersonaMap.set(String(userId), personaKey);
    return AI_PERSONAS[personaKey];
  }
  return AI_PERSONAS.astr;
}

export function resolveActivePersona(userId, requestedKey = null, invokerName = 'เพื่อน') {
  const targetKey =
    requestedKey && requestedKey !== 'current' ? requestedKey : getUserPersonaKey(userId);
  if (targetKey === 'custom') {
    const custom = getCustomPersona(userId);
    if (custom) {
      return {
        key: 'custom',
        name: custom.name,
        shortLabel: custom.shortLabel,
        color: custom.color,
        systemPrompt: buildCustomPersonaSystemPrompt(userId, invokerName),
      };
    }
  }
  const preset = AI_PERSONAS[targetKey] || AI_PERSONAS.astr;
  return preset;
}

export function getConversationHistory(sessionKey) {
  return conversationMemory.get(sessionKey) || [];
}

export function appendConversationTurn(sessionKey, userPrompt, assistantReply) {
  const prev = conversationMemory.get(sessionKey) || [];
  const updated = [
    ...prev,
    { role: 'user', content: String(userPrompt).slice(0, 600) },
    { role: 'assistant', content: String(assistantReply).slice(0, 900) },
  ].slice(-MAX_MEMORY_TURNS * 2);
  conversationMemory.set(sessionKey, updated);
}

export function clearConversationHistory(sessionKey) {
  conversationMemory.delete(sessionKey);
}

function truncateText(str, max = 3800) {
  const s = String(str ?? '').trim();
  return s.length > max ? `${s.slice(0, max - 3)}...` : s;
}

/**
 * กรองคำลงท้ายให้เป็นเพศหญิง 100% อย่างปลอดภัย (ไม่แตะต้องเนื้อหาภายใน Code Block)
 */
export function normalizeFemaleThaiVoice(rawText) {
  const str = String(rawText ?? '');
  const parts = str.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      return part
        .replace(/ครับผม/g, 'ค่ะ')
        .replace(/นะครับ/g, 'นะคะ')
        .replace(/(สวัสดี|ฝันดี|โชคดี|ยินดี)ครับ/g, '$1ค่ะ')
        .replace(/ขอบคุณครับ/g, 'ขอบคุณค่ะ')
        .replace(/(ขอโทษ|ขออภัย)ครับ/g, '$1นะคะ')
        .replace(
          /(ไหม|มั้ย|หรือเปล่า|รึเปล่า|เหรอ|หรอ|อะไร|ไหน|ยังไง|อย่างไร|ทำไม|ใคร|เมื่อไหร่|เท่าไหร่|กี่บาท|ดี)ครับ/g,
          '$1คะ'
        )
        .replace(/ครับ(\s*[?？])/g, 'คะ$1')
        .replace(/ครับ/g, 'ค่ะ')
        .replace(/กระผม/g, 'หนู')
        .replace(/ผม(ชื่อ|พร้อม|ยินดี|ขอ|คิดว่า|แนะนำ|เข้าใจ|สามารถ)/g, 'หนู$1')
        .replace(/(บอก|ถาม|ทัก)ผม(ได้)?/g, '$1หนู$2');
    })
    .join('');
}

/**
 * ทำความสะอาด API Key อัตโนมัติ (เผื่อผู้ใช้ก๊อปปี้ติดเครื่องหมายคำพูด ช่องว่าง ขึ้นบรรทัดใหม่ อักขระพิเศษ หรือติดชื่อตัวแปรนำหน้า)
 */
export function sanitizeApiKey(rawKey) {
  let cleaned = String(rawKey ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
  if (!cleaned) return '';
  cleaned = cleaned.replace(/^[A-Z0-9_]*API_KEY\s*=\s*/i, '').trim();
  cleaned = cleaned.replace(/^["'`“”‘’]+|["'`“”‘’]+$/g, '').trim();
  cleaned = cleaned.replace(/^Bearer\s+/i, '').trim();
  // เก็บเฉพาะอักขระ ASCII มาตรฐานที่อยู่ใน HTTP Header ได้โดยไม่เกิด ByteString TypeError
  cleaned = cleaned.replace(/[^\x21-\x7E]/g, '');
  return cleaned;
}

/**
 * ตรวจจับค่ายของ API Key จากรูปแบบตัวขึ้นต้นอัตโนมัติ
 * - รองรับทั้งคีย์ Google รุ่นใหม่ `AQ....` (Vertex AI Express Mode) และรุ่นดั้งเดิม `AIza...` (Google AI Studio)
 * - รองรับคีย์ Groq (`gsk_...`) และ OpenRouter (`sk-or-...`)
 */
function inferProviderFromKeyPrefix(cleanKey, fallbackId) {
  if (/^(AIza[0-9A-Za-z_-]{15,}|AQ\.[0-9A-Za-z._-]{15,})/.test(cleanKey)) return 'gemini';
  if (/^gsk_[0-9A-Za-z_-]{15,}/.test(cleanKey)) return 'groq';
  if (/^sk-or-v1-[0-9A-Za-z_-]{15,}/.test(cleanKey)) return 'openrouter';
  return fallbackId;
}

export function isVertexExpressApiKey(apiKey) {
  return /^AQ\.[0-9A-Za-z._-]{10,}/.test(String(apiKey || ''));
}

/**
 * ดึงรายการสมองกล AI ทั้งหมดที่มีการตั้งค่า API Key ไว้เรียงตามลำดับความสำคัญ
 * (ใส่ได้พร้อมกันหลายตัว! เช่น ใส่ทั้ง GEMINI_API_KEY และ GROQ_API_KEY บอทจะใช้ Gemini เป็นตัวหลัก และสลับไปใช้ Groq เป็นตัวสำรองอัตโนมัติทันทีหากคิวเต็ม!)
 */
export function detectConfiguredProviders(overrideConfig = null) {
  const list = [];
  const seenKeys = new Set();
  const customModel = process.env.AI_MODEL?.trim() || null;
  const explicitProvider = process.env.AI_PROVIDER?.trim()?.toLowerCase() || null;

  const pushProvider = ({ id, apiKey, explicitModel = null, baseUrl = null }) => {
    const cleanKey = sanitizeApiKey(apiKey);
    if (!cleanKey) return;
    const resolvedId = baseUrl ? id : inferProviderFromKeyPrefix(cleanKey, id);
    const dedupeKey = `${resolvedId}:${cleanKey}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);

    const isAqKey = resolvedId === 'gemini' && isVertexExpressApiKey(cleanKey);
    const modelToUse =
      explicitModel && resolvedId === id ? explicitModel : getDefaultModel(resolvedId);

    list.push({
      id: resolvedId,
      label: isAqKey ? 'Google Gemini API (AQ. Dual-Route)' : getProviderLabel(resolvedId),
      apiKey: cleanKey,
      model: modelToUse,
      baseUrl: baseUrl || null,
      isVertexExpress: isAqKey,
      hasExplicitModel: Boolean(explicitModel && resolvedId === id),
      swappedFromEnv: resolvedId !== id ? id : null,
      isFreeFallback: false,
    });
  };

  if (overrideConfig?.apiKey) {
    const prov = (overrideConfig.provider || 'gemini').toLowerCase();
    pushProvider({
      id: prov,
      apiKey: overrideConfig.apiKey,
      explicitModel: overrideConfig.model?.trim() || null,
    });
  }

  const genericKey = process.env.AI_API_KEY;
  if (explicitProvider && genericKey) {
    pushProvider({
      id: explicitProvider,
      apiKey: genericKey,
      explicitModel: customModel,
      baseUrl: process.env.AI_BASE_URL?.trim() || null,
    });
  }

  const envCandidates = [
    { id: 'gemini', envKey: 'GEMINI_API_KEY' },
    { id: 'groq', envKey: 'GROQ_API_KEY' },
    { id: 'openai', envKey: 'OPENAI_API_KEY' },
    { id: 'deepseek', envKey: 'DEEPSEEK_API_KEY' },
    { id: 'openrouter', envKey: 'OPENROUTER_API_KEY' },
    { id: 'pollinations_pro', envKey: 'POLLINATIONS_API_KEY' },
  ];

  // หากผู้ใช้กำหนด AI_PROVIDER เช่น AI_PROVIDER=groq ให้ดันค่ายนั้นขึ้นเป็นตัวหลักอันดับ 1
  if (explicitProvider) {
    envCandidates.sort((a, b) =>
      a.id === explicitProvider ? -1 : b.id === explicitProvider ? 1 : 0
    );
  }

  for (const item of envCandidates) {
    const rawVal = process.env[item.envKey];
    if (rawVal) {
      const useCustomModel =
        customModel && (!explicitProvider || explicitProvider === item.id) && list.length === 0
          ? customModel
          : null;
      pushProvider({
        id: item.id,
        apiKey: rawVal,
        explicitModel: useCustomModel,
      });
    }
  }

  return list;
}

/**
 * ตรวจสอบ Provider หลักที่ใช้อยู่ปัจจุบัน (หรือ Free AI หากยังไม่ได้ใส่คีย์)
 */
export function detectActiveAiProvider(overrideConfig = null) {
  const configured = detectConfiguredProviders(overrideConfig);
  if (configured.length > 0) {
    return configured[0];
  }

  return {
    id: 'pollinations',
    label: 'AstrBot Free AI (ใช้งานฟรีทันที ไม่ต้องใส่ Key)',
    apiKey: null,
    model: 'openai',
    isFreeFallback: true,
  };
}

function getProviderLabel(id) {
  const map = {
    gemini: 'Google Gemini API',
    groq: 'Groq Cloud AI',
    openai: 'OpenAI API',
    deepseek: 'DeepSeek API',
    openrouter: 'OpenRouter API',
    pollinations_pro: 'Pollinations Gen API',
    pollinations: 'AstrBot Free AI (ไม่ต้องใช้ Key)',
  };
  return map[id] || id.toUpperCase();
}

function getDefaultModel(id) {
  const map = {
    gemini: 'gemini-3.8-flash',
    groq: 'openai/gpt-oss-120b',
    openai: 'gpt-4o-mini',
    deepseek: 'deepseek-chat',
    openrouter: 'openai/gpt-4o-mini',
    pollinations_pro: 'openai/gpt-4o-mini',
    pollinations: 'openai',
  };
  return map[id] || 'gpt-4o-mini';
}

/**
 * 🛠️ AstrBot Agent Harness: ตรวจจับเจตนาและเรียกใช้เครื่องมือข้อมูลสดอัตโนมัติ (Weather / Crypto / Math / Time / Wiki)
 */
export async function runAstrAgentSkills(promptText) {
  const text = String(promptText || '').trim();
  const lower = text.toLowerCase();
  const contextBlocks = [];
  const usedSkills = [];

  // 1. เวลาและวันที่ปัจจุบันของไทย
  if (/(กี่โมง|เวลาเท่าไหร่|วันนี้วันอะไร|วันที่เท่าไหร่|what time|current date)/i.test(text)) {
    const nowTh = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      dateStyle: 'full',
      timeStyle: 'medium',
    }).format(new Date());
    contextBlocks.push(`[เวลาประเทศไทยปัจจุบัน (Asia/Bangkok)]: ${nowTh}`);
    usedSkills.push('🕒 เวลาปัจจุบัน');
  }

  // 2. เช็คสภาพอากาศอัตโนมัติ
  if (/(อากาศ|อุณหภูมิ|ฝนตกไหม|ร้อนไหม|หนาวไหม|พยากรณ์|weather)/i.test(text)) {
    const cityMatch = text.match(
      /(กรุงเทพ|เชียงใหม่|เชียงราย|ภูเก็ต|ขอนแก่น|หาดใหญ่|ชลบุรี|พัทยา|โคราช|นนทบุรี|โตเกียว|โอซาก้า|โซล|ลอนดอน|นิวยอร์ก|สิงคโปร์|bangkok|tokyo|seoul|london)/i
    );
    const city = cityMatch ? cityMatch[1] : 'กรุงเทพ';
    try {
      const wEmbed = await fetchWeatherEmbed(city);
      const summary = [
        wEmbed.title,
        wEmbed.description,
        ...(wEmbed.fields || []).map((f) => `${f.name}: ${f.value}`),
      ]
        .filter(Boolean)
        .join(' | ');
      contextBlocks.push(`[ข้อมูลสภาพอากาศสดจาก Open-Meteo]: ${summary}`);
      usedSkills.push(`🌤️ สภาพอากาศ (${city})`);
    } catch {
      // ignore tool error
    }
  }

  // 3. เช็คราคาคริปโตอัตโนมัติ
  const cryptoMatch = lower.match(
    /\b(btc|eth|sol|bnb|xrp|doge|ada|ton|bitcoin|ethereum|solana|บิตคอยน์|อีเธอเรียม)\b/i
  );
  if (cryptoMatch || /(ราคาเหรียญ|ราคาคริปโต|คริปโตวันนี้)/i.test(text)) {
    const rawCoin = (cryptoMatch?.[1] || 'BTC').toUpperCase();
    const coinMap = {
      BITCOIN: 'BTC',
      'บิตคอยน์': 'BTC',
      ETHEREUM: 'ETH',
      'อีเธอเรียม': 'ETH',
      SOLANA: 'SOL',
    };
    const symbol = coinMap[rawCoin] || rawCoin;
    try {
      const cEmbed = await fetchCryptoEmbed(symbol);
      const summary = [
        cEmbed.title,
        ...(cEmbed.fields || []).map((f) => `${f.name}: ${f.value}`),
      ].join(' | ');
      contextBlocks.push(`[ราคาคริปโตสดปัจจุบัน]: ${summary}`);
      usedSkills.push(`💰 ราคา ${symbol}`);
    } catch {
      // ignore tool error
    }
  }

  // 4. เครื่องคิดเลขแม่นยำสำหรับโจทย์คณิตศาสตร์
  const mathCandidate = text.match(/((?:sqrt\s*\(|[0-9(])[0-9.,+\-*/^()%×÷\s]{2,}[0-9%)])/i);
  if (mathCandidate && /[+\-*/^%×÷]|sqrt/i.test(mathCandidate[1])) {
    try {
      const val = evaluateSafeMath(mathCandidate[1]);
      contextBlocks.push(`[ผลคำนวณคณิตศาสตร์แม่นยำ]: ${mathCandidate[1].trim()} = ${val}`);
      usedSkills.push('🧮 คำนวณตัวเลข');
    } catch {
      // ignore non-math strings
    }
  }

  // 5. ค้นหาคลังความรู้ Wikipedia (RAG Knowledge Base — รองรับทั้ง "X คืออะไร" และ "ใครคือ X")
  const wikiPrefixMatch = text.match(/(?:ใครคือ|ประวัติของ|อธิบายเรื่อง)\s*([^\n?？!]{2,40})/i);
  const wikiSuffixMatch = text.match(/^([^\n?？!]{2,40}?)\s*คืออะไร/i);
  const rawWikiTopic = wikiPrefixMatch?.[1] || wikiSuffixMatch?.[1];
  if (rawWikiTopic) {
    const topic = rawWikiTopic.trim();
    try {
      const wikiRes = await fetch(
        `https://th.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`,
        { signal: AbortSignal.timeout(1600) }
      );
      if (wikiRes.ok) {
        const wikiJson = await wikiRes.json();
        if (wikiJson.extract) {
          contextBlocks.push(
            `[ความรู้จากสารานุกรม (${wikiJson.title})]: ${wikiJson.extract.slice(0, 600)}`
          );
          usedSkills.push('📚 ค้นคลังความรู้');
        }
      }
    } catch {
      // ignore offline or missing wiki article
    }
  }

  return { contextBlocks, usedSkills };
}

/**
 * เรียก LLM พร้อมระบบสลับคีย์สำรองอัตโนมัติ (Multi-Key Auto-Failover Chain)
 * เช่น หากใส่ทั้ง GEMINI_API_KEY และ GROQ_API_KEY -> ลอง Gemini ก่อน หากติดลิมิตจะสลับไป Groq ทันทีในเสี้ยววินาที!
 */
/**
 * จัดลำดับ messages สำหรับ Google Gemini API ให้ถูกต้องตามกฎ 100%:
 * - ต้องขึ้นต้นด้วย role: 'user' เสมอ (ห้ามมี 'model' อยู่หน้าสุดเด็ดขาด มิฉะนั้น Gemini จะคืน HTTP 400!)
 * - ต้องสลับ user <-> model เสมอ (รวมข้อความที่ติดกันเป็น role เดียวกันอัตโนมัติ)
 */
export function buildGeminiContents(messages) {
  const normalized = [];
  for (const m of messages || []) {
    if (!m || m.role === 'system') continue;
    const text = String(m.content ?? '').trim();
    if (!text) continue;
    const role = m.role === 'assistant' || m.role === 'model' ? 'model' : 'user';

    // ข้ามข้อความ 'model' ที่หลุดมาอยู่ก่อน 'user' ตัวแรก
    if (normalized.length === 0 && role === 'model') continue;

    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text = `${prev.parts[0].text}\n\n${text}`;
    } else {
      normalized.push({ role, parts: [{ text }] });
    }
  }

  if (normalized.length === 0) {
    normalized.push({ role: 'user', parts: [{ text: 'สวัสดีค่ะ' }] });
  } else if (normalized[normalized.length - 1].role === 'model') {
    normalized.push({ role: 'user', parts: [{ text: 'ช่วยตอบต่อได้เลยค่ะ' }] });
  }

  return normalized;
}

/**
 * จัดลำดับ messages สำหรับ OpenAI / Groq / Llama Chat Completions:
 * - รวม system ไว้ตัวแรกสุด
 * - ไม่ให้มี assistant โผล่ก่อน user ตัวแรก และรวมข้อความ role ซ้ำติดกัน
 */
export function normalizeOpenAiMessages(messages) {
  const sysParts = [];
  const turns = [];

  for (const m of messages || []) {
    if (!m) continue;
    const text = String(m.content ?? '').trim();
    if (!text) continue;

    if (m.role === 'system') {
      sysParts.push(text);
      continue;
    }

    const role = m.role === 'assistant' ? 'assistant' : 'user';
    if (turns.length === 0 && role === 'assistant') continue;

    const prev = turns[turns.length - 1];
    if (prev && prev.role === role) {
      prev.content = `${prev.content}\n\n${text}`;
    } else {
      turns.push({ role, content: text });
    }
  }

  if (turns.length === 0) {
    turns.push({ role: 'user', content: 'สวัสดีค่ะ' });
  }

  const out = [];
  if (sysParts.length > 0) {
    out.push({ role: 'system', content: sysParts.join('\n\n') });
  }
  out.push(...turns);
  return out;
}

const ENDPOINT_MAP = {
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  pollinations: 'https://gen.pollinations.ai/v1/chat/completions',
  pollinations_pro: 'https://gen.pollinations.ai/v1/chat/completions',
};

function isAuthKeyError(errMessage = '') {
  return /(HTTP\s*(401|403)|API_KEY_INVALID|API key not valid|invalid_api_key|Incorrect API key|key expired|PERMISSION_DENIED)/i.test(
    String(errMessage)
  );
}

/**
 * ลบข้อมูลคีย์ความลับออกจากข้อความ Error 100% ก่อนบันทึก Log หรือแสดงผลสถานะ
 */
function redactSecrets(rawMessage, apiKey = '') {
  let text = String(rawMessage ?? '').replace(/\s+/g, ' ').trim();
  if (apiKey && apiKey.length >= 6) {
    text = text.split(apiKey).join('[REDACTED]');
  }
  text = text
    .replace(
      /\b(AQ\.[0-9A-Za-z._-]{8,}|AIza[0-9A-Za-z_-]{8,}|gsk_[0-9A-Za-z_-]{8,}|sk-[0-9A-Za-z_-]{8,})\b/g,
      '[REDACTED]'
    )
    .slice(0, 140);
  return text;
}

/**
 * เก็บ Error ที่สำคัญที่สุด (ไม่ให้ HTTP 404 ของโมเดลสำรองมาทับ HTTP 401/403/429 ของโมเดลหลัก!)
 */
function pickMoreInformativeError(prevErr, nextErr) {
  if (!prevErr) return nextErr;
  const prevMsg = String(prevErr?.message || '');
  const nextMsg = String(nextErr?.message || '');
  if (isAuthKeyError(prevMsg)) return prevErr;
  if (/429|RESOURCE_EXHAUSTED/i.test(prevMsg) && /HTTP\s*404/i.test(nextMsg)) {
    return prevErr;
  }
  return nextErr;
}

// แคชชื่อโมเดลและ Surface ที่ค้นพบสดจากแต่ละค่าย
let cachedDynamicGeminiModel = null;
let cachedDynamicGroqModel = null;
const cachedGeminiSurfaceByKey = new Map(); // apiKey -> 'studio' | 'vertex'
const cachedDeadAuthKeyUntil = new Map(); // apiKey -> expiry timestamp ms

async function discoverActiveGeminiModel(apiKey) {
  if (cachedDynamicGeminiModel) return cachedDynamicGeminiModel;
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=50', {
      headers: {
        'x-goog-api-key': apiKey,
        'User-Agent': 'google-genai-sdk/3.6.1 gl-node/22',
      },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const models = Array.isArray(data?.models) ? data.models : [];
    const textModels = models
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent') &&
          typeof m.name === 'string' &&
          !/embedding|imagen|veo|tts|audio|image|live|aqa|robotics/i.test(m.name)
      )
      .map((m) => m.name.replace(/^models\//, ''));

    const preferred =
      textModels.find((n) => /flash/i.test(n) && !/lite/i.test(n)) ||
      textModels.find((n) => /flash/i.test(n)) ||
      textModels[0] ||
      null;
    if (preferred) cachedDynamicGeminiModel = preferred;
    return preferred;
  } catch {
    return null;
  }
}

async function discoverActiveGroqModel(apiKey) {
  if (cachedDynamicGroqModel) return cachedDynamicGroqModel;
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
        'User-Agent': 'groq-node/1.6.0 (+https://discord-bot2-lovat.vercel.app)',
      },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const ids = (Array.isArray(data?.data) ? data.data : [])
      .filter((m) => m?.id && m.active !== false)
      .map((m) => String(m.id))
      .filter((id) => !/whisper|guard|tts|playai|orpheus|embed|safeguard/i.test(id));

    const preferred =
      ids.find((id) => /gpt-oss-120b|llama-4-scout|llama-3\.3-70b/i.test(id)) ||
      ids.find((id) => /gpt-oss|llama|qwen|kimi/i.test(id)) ||
      ids[0] ||
      null;
    if (preferred) cachedDynamicGroqModel = preferred;
    return preferred;
  } catch {
    return null;
  }
}

/**
 * เรียกใช้งาน Provider หนึ่งตัวพร้อมระบบสลับโมเดลย่อย + ค้นหาโมเดลอัตโนมัติ (ใช้ร่วมกันทั้งตอนแชทจริงและตอนเช็ค /aistatus)
 */
async function callConfiguredProvider(prov, messages, perCallTimeoutMs = 7000) {
  if (prov.id === 'gemini') {
    return callGoogleGemini(prov, messages, perCallTimeoutMs);
  }

  const url = prov.baseUrl || ENDPOINT_MAP[prov.id] || ENDPOINT_MAP.openai;
  const candidateModels =
    prov.id === 'groq' && !prov.hasExplicitModel
      ? [
          ...new Set([
            ...(cachedDynamicGroqModel ? [cachedDynamicGroqModel] : []),
            prov.model,
            'openai/gpt-oss-120b',
            'meta-llama/llama-4-scout-17b-16e-instruct',
            'openai/gpt-oss-20b',
            'llama-3.3-70b-versatile',
            'llama-3.1-8b-instant',
          ]),
        ]
      : [prov.model];

  let bestErr = null;
  let allModelNotFoundOrDecommissioned = true;

  for (const modelName of candidateModels) {
    try {
      const reply = await callOpenAiCompatible(
        url,
        prov.apiKey,
        modelName,
        messages,
        perCallTimeoutMs
      );
      return { reply, usedModel: modelName };
    } catch (modelErr) {
      bestErr = pickMoreInformativeError(bestErr, modelErr);
      const errStr = String(modelErr?.message || '');
      if (isAuthKeyError(errStr)) {
        allModelNotFoundOrDecommissioned = false;
        break;
      }
      if (!/(decommissioned|model_not_found|does not exist|HTTP\s*404)/i.test(errStr)) {
        allModelNotFoundOrDecommissioned = false;
      }
    }
  }

  // หากชื่อโมเดลทั้งหมดของ Groq เปลี่ยนเวอร์ชัน ให้ดึงชื่อโมเดลที่เปิดใช้งานจริงจาก /openai/v1/models อัตโนมัติ!
  if (prov.id === 'groq' && !prov.hasExplicitModel && allModelNotFoundOrDecommissioned) {
    const discovered = await discoverActiveGroqModel(prov.apiKey);
    if (discovered && !candidateModels.includes(discovered)) {
      const reply = await callOpenAiCompatible(
        url,
        prov.apiKey,
        discovered,
        messages,
        perCallTimeoutMs
      );
      return { reply, usedModel: discovered };
    }
  }

  throw bestErr || new Error(`${prov.id} failed`);
}

/**
 * เรียก LLM พร้อมระบบสลับคีย์สำรองอัตโนมัติ (Multi-Key Auto-Failover Chain)
 * เช่น หากใส่ทั้ง GEMINI_API_KEY และ GROQ_API_KEY -> ลอง Gemini ก่อน หากติดลิมิตจะสลับไป Groq ทันทีในเสี้ยววินาที!
 */
export async function callLlmCompletion({
  messages,
  overrideConfig = null,
  timeoutMs = 18000,
}) {
  const configuredList = detectConfiguredProviders(overrideConfig);
  const perCallTimeout =
    configuredList.length > 1 ? Math.min(timeoutMs, 6500) : Math.min(timeoutMs, 12000);
  const providerErrors = [];

  // 1. วนลองทุก API Key ที่ผู้ใช้ตั้งค่าไว้ตามลำดับ (เช่น Gemini -> Groq -> ...)
  for (const prov of configuredList) {
    try {
      const { reply, usedModel } = await callConfiguredProvider(prov, messages, perCallTimeout);
      return {
        text: normalizeFemaleThaiVoice(reply),
        providerLabel: prov.label,
        model: usedModel,
      };
    } catch (provErr) {
      const safeMsg = redactSecrets(provErr?.message || 'unknown error', prov.apiKey);
      providerErrors.push({ id: prov.id, label: prov.label, error: safeMsg });
      console.warn(`[AI Failover] ${prov.id} failed: ${safeMsg}`);
    }
  }

  // 2. โหมดฟรีสำรองอัตโนมัติโดยไม่ต้องใช้ API Key (Pollinations Multi-Model Pool)
  try {
    const freeText = await callFreeKeylessAi(messages, Math.min(timeoutMs, 9000));
    return {
      text: normalizeFemaleThaiVoice(freeText),
      providerLabel: 'AstrBot Free AI',
      model: 'gpt-4o-mini (Free)',
    };
  } catch (err) {
    // 3. ระบบสำรองชั้นสุดท้ายกรณีออฟไลน์หรือคิวเต็มทั้งหมด
    const allConfiguredAuthInvalid =
      providerErrors.length > 0 && providerErrors.every((e) => isAuthKeyError(e.error));
    const errorKind = allConfiguredAuthInvalid
      ? 'AUTH_INVALID'
      : providerErrors.length > 0
        ? 'CONFIGURED_UNAVAILABLE'
        : err?.message || 'FREE_BUSY';

    const fallbackText = buildSmartOfflineReply(messages, errorKind);
    return {
      text: normalizeFemaleThaiVoice(fallbackText),
      providerLabel: 'AstrBot Built-in Agent',
      model: 'local-fallback',
    };
  }
}

async function callGoogleGemini(provider, messages, timeoutMs) {
  // หากคีย์เคยตรวจพบว่าใช้ไม่ได้ทั้งสองฝั่งในรอบ 45 วินาทีที่ผ่านมา และเป็นการแชทสด ให้ข้ามไปคีย์สำรอง (เช่น Groq) ทันทีใน 0 ms!
  const deadUntil = cachedDeadAuthKeyUntil.get(provider.apiKey);
  if (!provider._forceLiveProbe && deadUntil && Date.now() < deadUntil) {
    throw new Error('Gemini API_KEY_INVALID (cached fast-failover)');
  }

  const systemMsg = messages
    .filter((m) => m?.role === 'system' && m?.content)
    .map((m) => m.content.trim())
    .join('\n\n');
  const contents = buildGeminiContents(messages);
  const isAqKey = Boolean(provider.isVertexExpress) || isVertexExpressApiKey(provider.apiKey);

  // Google ออกคีย์ขึ้นต้น `AQ.` ให้ทั้ง Google AI Studio (`generativelanguage.googleapis.com`) และ Vertex AI Express (`aiplatform.googleapis.com`)
  // ดังนั้นสำหรับคีย์ `AQ.` เราจะลองฝั่งที่แคชไว้ก่อน และสลับลองทั้ง 2 ฝั่งให้อัตโนมัติทันที!
  const explicitVertexUrl = String(provider.baseUrl || '').includes('aiplatform.googleapis.com');
  const cachedSurface = cachedGeminiSurfaceByKey.get(provider.apiKey);
  const surfacesToTry = explicitVertexUrl
    ? ['vertex']
    : isAqKey
      ? cachedSurface === 'vertex'
        ? ['vertex', 'studio']
        : ['studio', 'vertex']
      : ['studio'];

  const getModelsForSurface = (surface) => {
    if (provider.hasExplicitModel) return [provider.model];
    if (surface === 'vertex') {
      return [
        ...new Set([
          'gemini-3.8-flash',
          'gemini-3.5-flash',
          'gemini-3.5-flash-lite',
          'gemini-2.5-flash',
        ]),
      ];
    }
    return [
      ...new Set([
        ...(cachedDynamicGeminiModel ? [cachedDynamicGeminiModel] : []),
        provider.model,
        'gemini-3.8-flash',
        'gemini-3.6-flash',
        'gemini-3.5-flash',
        'gemini-3.5-flash-lite',
        'gemini-flash-latest',
        'gemini-2.5-flash',
      ]),
    ];
  };

  const buildEndpointUrl = (modelName, surface) =>
    surface === 'vertex'
      ? `https://aiplatform.googleapis.com/v1beta1/publishers/google/models/${encodeURIComponent(
          modelName
        )}:generateContent`
      : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent`;

  const attemptModel = async (modelName, surface) => {
    const isGemini25Flash = /^gemini-2\.5-flash/i.test(modelName);
    const isGemini36Plus = /^gemini-(3\.[6-9]|[4-9])/i.test(modelName);
    const generationConfig = {
      maxOutputTokens: isGemini25Flash ? 1500 : 4096,
    };
    // Gemini 3.6+ ยกเลิกพารามิเตอร์ temperature ส่วนรุ่นก่อนหน้ายังใช้ได้ปกติ
    if (!isGemini36Plus) {
      generationConfig.temperature = 0.7;
    }
    if (isGemini25Flash) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }

    const body = { contents, generationConfig };
    if (systemMsg) {
      body.systemInstruction = { role: 'user', parts: [{ text: systemMsg }] };
    }

    const url = buildEndpointUrl(modelName, surface);

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': provider.apiKey,
        'User-Agent': 'google-genai-sdk/3.6.1 gl-node/22',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const tag = surface === 'vertex' ? 'Vertex' : 'Studio';
      const err = new Error(
        `Gemini:${tag} (${modelName}) HTTP ${res.status}: ${errBody.slice(0, 200)}`
      );
      err.status = res.status;
      throw err;
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const visibleParts = parts.filter((p) => !p?.thought && typeof p?.text === 'string');
    const reply = (visibleParts.length > 0 ? visibleParts : parts)
      .map((p) => p?.text || '')
      .join('')
      .trim();

    if (reply) {
      cachedGeminiSurfaceByKey.set(provider.apiKey, surface);
      cachedDeadAuthKeyUntil.delete(provider.apiKey);
      return { reply, usedModel: modelName, usedSurface: surface };
    }
    throw new Error(
      `Gemini (${modelName}) empty output (${data?.candidates?.[0]?.finishReason || 'NO_PARTS'})`
    );
  };

  const surfaceErrors = [];
  let allSurfacesAuthFailed = true;

  for (const surface of surfacesToTry) {
    let surfaceErr = null;
    let sawOnly404 = true;
    const models = getModelsForSurface(surface);

    for (const modelName of models) {
      try {
        return await attemptModel(modelName, surface);
      } catch (e) {
        surfaceErr = pickMoreInformativeError(surfaceErr, e);
        const errMsg = String(e?.message || '');
        if (isAuthKeyError(errMsg)) {
          sawOnly404 = false;
          break;
        }
        if (e?.status !== 404) {
          sawOnly404 = false;
        }
      }
    }

    if (!provider.hasExplicitModel && surface === 'studio' && sawOnly404) {
      const discovered = await discoverActiveGeminiModel(provider.apiKey);
      if (discovered && !models.includes(discovered)) {
        try {
          return await attemptModel(discovered, 'studio');
        } catch (discErr) {
          surfaceErr = pickMoreInformativeError(surfaceErr, discErr);
        }
      }
    }

    if (surfaceErr) {
      if (!isAuthKeyError(String(surfaceErr.message || ''))) {
        allSurfacesAuthFailed = false;
      }
      surfaceErrors.push(surfaceErr);
    }
  }

  if (allSurfacesAuthFailed && surfaceErrors.length > 0) {
    cachedDeadAuthKeyUntil.set(provider.apiKey, Date.now() + 45_000);
  }

  if (surfaceErrors.length > 1) {
    const combined = new Error(surfaceErrors.map((e) => e.message).join(' || '));
    throw combined;
  }

  throw surfaceErrors[0] || new Error('Gemini request failed');
}

async function callOpenAiCompatible(url, apiKey, model, messages, timeoutMs) {
  const cleanMessages = normalizeOpenAiMessages(messages);
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    // ป้องกัน Cloudflare บล็อก default User-Agent: node (Error 1010 / 403) บน Vercel Serverless
    'User-Agent': 'groq-node/1.6.0 (+https://discord-bot2-lovat.vercel.app)',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (url.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = 'https://discord-bot2-lovat.vercel.app';
    headers['X-Title'] = 'Discord Bot AstrBot Edition';
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: cleanMessages,
      temperature: 0.7,
      max_tokens: 1200,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`LLM (${model}) HTTP ${res.status}: ${errBody.slice(0, 160)}`);
  }

  const data = await res.json();
  const rawReply = data?.choices?.[0]?.message?.content || '';
  const reply = String(rawReply).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!reply) throw new Error('Empty LLM completion');
  return reply;
}

function extractValidAiReply(rawText) {
  const trimmed = String(rawText ?? '').trim();
  if (!trimmed) return null;
  if (/^(<!doctype|<html|error\s*\d{3}|too many requests|rate limit)/i.test(trimmed)) {
    return null;
  }
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed?.error) return null;
      const msg =
        parsed?.choices?.[0]?.message?.content?.trim() ||
        (typeof parsed?.response === 'string' ? parsed.response.trim() : null);
      if (msg) return msg;
    } catch {
      // plain text starting with '{'
    }
  }
  return trimmed;
}

function buildCompactAsciiSystemPrompt(thaiSys = '') {
  if (thaiSys.includes('เนโกะจัง')) {
    return 'Reply in Thai as Neko-chan, a cute sweet catgirl (female 100%, use ค่ะ/คะ/นะคะ/เมี๊ยว~, pronoun หนู/เนโกะ, NEVER ครับ/ผม). Short natural chat, no headers.';
  }
  if (thaiSys.includes('ปากแซ่บ')) {
    return 'Reply in Thai as a witty playful female best friend (female 100%, use ค่ะ/คะ/จ้า/ย่ะ, NEVER ครับ/ผม). Funny, natural short chat, no headers.';
  }
  if (thaiSys.includes('Senior')) {
    return 'Reply in Thai as a kind female Senior Developer (female 100%, use ค่ะ/คะ/นะคะ, NEVER ครับ/ผม). Concise answer with clean markdown code blocks.';
  }
  if (thaiSys.includes('เซนเซย์')) {
    return 'Reply in Thai as a kind female tutor Sensei (female 100%, use ค่ะ/คะ/นะคะ, NEVER ครับ/ผม). Clear easy-to-follow explanation.';
  }
  return 'Reply in Thai as a sweet friendly helpful girl on Discord (female 100%, use ค่ะ/คะ/นะคะ, pronoun หนู/เรา, NEVER ครับ/ผม). Natural conversational reply only, never repeat the user question.';
}

async function callFreeKeylessAi(messages, timeoutMs) {
  const rawSys = messages.find((m) => m.role === 'system')?.content || '';
  const compactSys = buildCompactAsciiSystemPrompt(rawSys);
  const compactMessages = [
    { role: 'system', content: compactSys },
    ...messages.filter((m) => m.role !== 'system').slice(-6),
  ];
  const seed = Math.floor(Math.random() * 100000);
  const commonHeaders = {
    'Content-Type': 'application/json',
    'User-Agent': 'DiscordBot-Mahi/3.5 (+https://discord-bot2-lovat.vercel.app)',
    Referer: 'https://discord-bot2-lovat.vercel.app/',
  };

  // ชั้นที่ 1: POST OpenAI-compatible endpoint (รองรับบริบทหลายประโยคเต็มรูปแบบ)
  for (const postUrl of ['https://text.pollinations.ai/openai', 'https://text.pollinations.ai/']) {
    try {
      const res = await fetch(postUrl, {
        method: 'POST',
        headers: commonHeaders,
        body: JSON.stringify({
          model: 'openai',
          messages: compactMessages,
          seed,
        }),
        signal: AbortSignal.timeout(Math.min(timeoutMs, 7500)),
      });

      if (res.ok) {
        const bodyText = await res.text();
        const extracted = extractValidAiReply(bodyText);
        if (extracted) return extracted;
      } else if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 450));
      }
    } catch {
      // หากเชื่อมต่อไม่ได้ (เช่น อยู่ใน Sandbox ออฟไลน์) ข้ามไปลองขั้นถัดไปแบบไม่หน่วงเวลา
    }
  }

  // ชั้นที่ 2: Compact GET endpoint (ใช้ ASCII System Prompt สั้นกะทัดรัด ไม่ติดปัญหา URL ภาษาไทยยาวเกินกำหนด!)
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const shortUserPrompt = lastUser.slice(0, 280);

  for (const url of [
    `https://text.pollinations.ai/${encodeURIComponent(
      shortUserPrompt
    )}?model=openai&seed=${seed}&system=${encodeURIComponent(compactSys)}`,
    `https://text.pollinations.ai/${encodeURIComponent(
      shortUserPrompt
    )}?model=mistral&seed=${seed}&system=${encodeURIComponent(compactSys)}`,
    `https://gen.pollinations.ai/text/${encodeURIComponent(
      shortUserPrompt
    )}?system=${encodeURIComponent(compactSys)}`,
  ]) {
    try {
      const res2 = await fetch(url, {
        headers: {
          'User-Agent': commonHeaders['User-Agent'],
          Referer: commonHeaders.Referer,
        },
        signal: AbortSignal.timeout(5500),
      });
      if (res2.ok) {
        const extracted = extractValidAiReply(await res2.text());
        if (extracted) return extracted;
      }
    } catch {
      // try next model pool
    }
  }

  throw new Error('All free keyless AI endpoints unavailable or rate-limited');
}

/**
 * ระบบตอบกลับสำรองอัจฉริยะ (ทำงานเฉพาะกรณีรันใน Sandbox ออฟไลน์ หรือคิวเต็มจริงๆ เท่านั้น)
 */
function buildSmartOfflineReply(messages, errorKind = '') {
  const sys = messages.find((m) => m.role === 'system')?.content || '';
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const isNeko = sys.includes('เนโกะจัง');
  const isRoast = sys.includes('ปากแซ่บ');
  const isCoder = sys.includes('Senior');

  // หากมีข้อมูลจาก Agent Skills แนบมาใน prompt ให้ดึงมาสรุปตอบอย่างชาญฉลาด
  const toolMatch = lastUser.match(
    /\[ข้อมูลสดจาก(?:ระบบ| Agent Skills)\]:\n([\s\S]+?)\n\n\[(?:ข้อความจากผู้ใช้|คำถามของผู้ใช้)\]:\n([\s\S]+)/
  );
  const toolData = toolMatch ? toolMatch[1].trim() : null;
  const cleanQuestion = toolMatch ? toolMatch[2].trim() : lastUser;

  const suffix = isNeko ? ' เมี๊ยว~ 🐾✨' : isRoast ? ' 😎🔥' : '';

  if (toolData) {
    return `หนูไปเช็คข้อมูลล่าสุดมาให้แล้วนะคะ 😊✨\n\n${toolData}${suffix}`;
  }

  if (isCoder || /เขียนโค้ด|code|function|javascript|python/i.test(cleanQuestion)) {
    return [
      'จัดตัวอย่างโค้ดให้เลยนะคะ 💻✨',
      '```js',
      'async function solveTask(input) {',
      '  console.log("Processing:", input);',
      '  return { ok: true, result: input };',
      '}',
      '```',
      `ถ้าอยากให้ปรับตรงไหนเพิ่ม บอกหนูได้เลยนะคะ!${suffix}`,
    ].join('\n');
  }

  if (/(อยู่ไหม|อยู่มั้ย|สวัสดี|หวัดดี|ดีจ้า|ดีค่ะ|ทัก|ฮัลโหล|hello|hi\b)/i.test(cleanQuestion)) {
    return `อยู่นี่แล้วค่ะ 😊 มีอะไรให้หนูช่วยไหมคะ?${suffix}`;
  }

  if (/(ชื่ออะไร|เป็นใคร|แนะนำตัว)/i.test(cleanQuestion)) {
    return `หนูเป็นบอทผู้ช่วยสาวประจำเซิร์ฟเวอร์นี้ค่ะ 😊 ชวนคุยเล่น ถามความรู้ เช็คอากาศ ราคาเหรียญ หรือให้ช่วยเขียนโค้ดได้หมดเลยนะคะ!${suffix}`;
  }

  if (/(กินอะไรดี|หิว|แนะนำของกิน|เมนู)/i.test(cleanQuestion)) {
    const foods = ['ชาบูร้อนๆ 🍲', 'กะเพราหมูกรอบไข่ดาวเยิ้มๆ 🍳', 'ซูชิแซลมอนคำโตๆ 🍣', 'หมูกระทะเยียวยาทุกสิ่ง 🥓', 'ก๋วยเตี๋ยวต้มยำแซ่บๆ 🍜'];
    const pick = foods[Math.floor(Math.random() * foods.length)];
    return `มื้อนี้หนูขอป้ายยา **${pick}** เลยค่ะ อร่อยฟินแน่นอน! 😋${suffix}`;
  }

  if (/(เหนื่อย|ท้อ|เครียด|เศร้า|ขอกำลังใจ)/i.test(cleanQuestion)) {
    return `โอ๋ๆ นะคะ 🫂 วันนี้เก่งมากๆ แล้ว พักสายตาดื่มน้ำเย็นๆ สักนิดนะ หนูอยู่เป็นเพื่อนตรงนี้เสมอเลยค่ะ 💕${suffix}`;
  }

  if (/(ขอบคุณ|แต้งกิ้ว|thank)/i.test(cleanQuestion)) {
    return `ยินดีมากๆ เลยค่ะ 😊 มีอะไรเรียกหนูได้ตลอดเลยน้า!${suffix}`;
  }

  if (errorKind === 'AUTH_INVALID') {
    return `แง~ หนูลองเชื่อมต่อไปยัง API Key ที่ตั้งค่าไว้แล้ว แต่ระบบแจ้งว่า **คีย์ไม่ถูกต้องหรือถูกระงับค่ะ** 🥺 ลองพิมพ์คำสั่ง \`/aistatus\` เพื่อเช็คผลตรวจคีย์แต่ละตัวได้เลยนะคะ!${suffix}`;
  }

  if (errorKind === 'CONFIGURED_UNAVAILABLE') {
    return `แง~ เมื่อกี้เซิร์ฟเวอร์ AI ต้นทางตอบช้าหรือติดโควต้าชั่วคราวค่ะ 🥺 รอสัก 3 วินาทีแล้วลองทักมาใหม่อีกที หรือพิมพ์ \`/aistatus\` เช็คสถานะคีย์ได้เลยนะคะ!${suffix}`;
  }

  return `แง~ เมื่อกี้สมอง AI ฟรีคิวแน่นชั่วคราวค่ะ 🥺 รอสัก 3 วินาทีแล้วลองส่งข้อความเดิมมาใหม่อีกทีนะคะ!${suffix}`;
}

/**
 * สร้างข้อความตอบกลับแบบธรรมชาติล้วนๆ เหมือนผู้หญิงคุยแชทจริงๆ (ไม่มีกรอบ Embed รกรุงรัง!)
 */
export async function generateAiChatPayload({
  prompt,
  personaKey,
  userId,
  channelId,
  invokerName = 'เพื่อน',
  priorContext = null,
  overrideConfig = null,
}) {
  const persona = resolveActivePersona(userId, personaKey, invokerName);
  const resolvedKey = persona.key;
  const sessionKey = `${channelId || 'dm'}:${userId || 'anon'}`;

  // 1. เรียกใช้ Agent Skills หาข้อมูลสดประกอบคำตอบเงียบๆ เบื้องหลัง
  const { contextBlocks } = await runAstrAgentSkills(prompt);

  // 2. เตรียมประวัติบทสนทนา (จับคู่ user -> assistant เสมอ เพื่อไม่ให้มี assistant โผล่เป็นตัวแรกจน Gemini คืน HTTP 400!)
  const history = [...getConversationHistory(sessionKey)];
  if (priorContext && history.length === 0) {
    history.push(
      { role: 'user', content: '(ข้อความสนทนาก่อนหน้า)' },
      { role: 'assistant', content: priorContext.slice(0, 700) }
    );
  }

  const enrichedUserMessage =
    contextBlocks.length > 0
      ? `[ข้อมูลสดจากระบบ]:\n${contextBlocks.join('\n')}\n\n[ข้อความจากผู้ใช้]:\n${prompt}`
      : prompt;

  const affectionHint = buildAffectionPromptHint(userId, invokerName);

  const messages = [
    {
      role: 'system',
      content: `${persona.systemPrompt}\n${affectionHint}\nกฎสำคัญมาก: คุณเป็นผู้หญิง 100% ต้องลงท้ายด้วย "ค่ะ", "คะ", "นะคะ" เสมอ ห้ามพูดคำว่า "ครับ" หรือ "ผม" เด็ดขาด! ตอบเป็นข้อความแชทสั้นๆ เป็นธรรมชาติเหมือนคุยกับเพื่อนใน Discord ไม่ต้องใส่หัวข้อ ไม่ต้องทวนคำถามของผู้ใช้`,
    },
    ...history,
    { role: 'user', content: enrichedUserMessage },
  ];

  const completion = await callLlmCompletion({ messages, overrideConfig });
  if (completion.model !== 'local-fallback') {
    appendConversationTurn(sessionKey, prompt, completion.text);
    addAffectionFromChat(userId, 3);
  }

  return {
    content: truncateText(completion.text, 1950),
    embeds: [],
    allowed_mentions: { parse: [] },
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 2,
            label: '💬 พิมพ์คุยต่อ',
            custom_id: `ai:followup:${resolvedKey}`,
          },
          {
            type: 2,
            style: 2,
            label: '💕 ค่าความสนิท',
            custom_id: 'kirara:affection:view',
          },
        ],
      },
    ],
  };
}

/**
 * สร้างการ์ดเลือกบุคลิก `/persona` (AstrBot + Kirara Custom Persona Studio)
 */
export function buildPersonaSelectorPayload(userId, invokerName, updatedNow = false) {
  const active = resolveActivePersona(userId, null, invokerName);
  const activeKey = active.key;
  const customSaved = getCustomPersona(userId);

  const presetLines = Object.values(AI_PERSONAS).map(
    (p) => `${p.key === activeKey ? '🟢 **[ใช้อยู่]**' : '⚪'} **${p.name}**`
  );
  if (customSaved) {
    presetLines.push(
      `${activeKey === 'custom' ? '🟢 **[ใช้อยู่]**' : '⚪'} **${customSaved.name}** — *"${customSaved.traits.slice(0, 70)}"*`
    );
  } else {
    presetLines.push(
      '✨ **ปั้นนิสัยตัวละครเอง (Kirara DIY)** — *กดปุ่ม `🎨 ปั้นตัวละครเอง` ด้านล่างเพื่อตั้งชื่อและนิสัยได้ตามใจ!*'
    );
  }

  const row1Keys = ['astr', 'maid', 'neko', 'roast'];
  const row2Keys = ['coder', 'sensei'];

  return {
    embeds: [
      {
        title: '🎭 เลือกหรือปั้นบุคลิกสาว AI ประจำตัวคุณค่ะ (Kirara Persona Studio)',
        description: [
          updatedNow
            ? `✅ เปลี่ยนบุคลิกประจำตัวของ **@${invokerName}** เป็น **${active.name}** เรียบร้อยแล้วค่ะ!`
            : `บุคลิก AI ปัจจุบันของ **@${invokerName}** คือ: **${active.name}** ค่ะ`,
          '',
          presetLines.join('\n'),
          '',
          '👇 กดปุ่มเลือกโหมดสำเร็จรูป หรือกด **`🎨 ปั้นตัวละครเอง`** เพื่อออกแบบชื่อและนิสัยน้องได้อิสระเลยนะคะ!',
        ].join('\n'),
        color: active.color,
        timestamp: new Date().toISOString(),
        footer: { text: 'บุคลิกที่เลือกจะใช้เป็นค่าเริ่มต้นเวลาคุยกับ AI ทุกช่องทางค่ะ 💕' },
      },
    ],
    components: [
      {
        type: 1,
        components: row1Keys.map((k) => {
          const p = AI_PERSONAS[k];
          return {
            type: 2,
            style: p.key === activeKey ? 3 : 2,
            label: p.shortLabel,
            custom_id: `persona:set:${p.key}`,
          };
        }),
      },
      {
        type: 1,
        components: [
          ...row2Keys.map((k) => {
            const p = AI_PERSONAS[k];
            return {
              type: 2,
              style: p.key === activeKey ? 3 : 2,
              label: p.shortLabel,
              custom_id: `persona:set:${p.key}`,
            };
          }),
          ...(customSaved
            ? [
                {
                  type: 2,
                  style: activeKey === 'custom' ? 3 : 1,
                  label: customSaved.shortLabel,
                  custom_id: 'persona:set:custom',
                },
              ]
            : []),
          {
            type: 2,
            style: 1,
            label: customSaved ? '✏️ แก้นิสัยตัวละคร' : '🎨 ปั้นตัวละครเอง',
            custom_id: 'kirara:persona_modal_open',
          },
          {
            type: 2,
            style: 2,
            label: '💕 ค่าความสนิท',
            custom_id: 'kirara:affection:view',
          },
        ],
      },
    ],
  };
}

/**
 * สรุปข้อความ `/summarize`
 */
export async function generateSummaryPayload(text, format = 'bullets', invokerName, overrideConfig = null) {
  const formatPrompts = {
    bullets: 'สรุปเป็นหัวข้อย่อย (Bullet Points) สั้นกระชับ อ่านจบใน 10 วินาที พร้อมไฮไลต์ประเด็นสำคัญ',
    tldr: 'สรุปแบบ TL;DR สั้นที่สุด ไม่เกิน 3 บรรทัด เอาเฉพาะใจความหลักล้วนๆ',
    actions: 'สกัดออกมาเป็นรายการสิ่งที่ต้องทำต่อ (Action Items / To-Do List) อย่างชัดเจน',
  };

  const instruction = formatPrompts[format] || formatPrompts.bullets;
  const completion = await callLlmCompletion({
    overrideConfig,
    messages: [
      {
        role: 'system',
        content: `คุณคือผู้ช่วยสาวผู้เชี่ยวชาญด้านการสรุปเนื้อหาภาษาไทย (เพศหญิง ใช้คำลงท้าย ค่ะ / คะ / นะคะ ห้ามใช้ ครับ หรือแทนตัวเองว่า ผม) ตอบกลับตามรูปแบบนี้: ${instruction}`,
      },
      {
        role: 'user',
        content: `ช่วยสรุปเนื้อหาต่อไปนี้ให้หน่อย:\n\n${String(text).slice(0, 3000)}`,
      },
    ],
  });

  return {
    embeds: [
      {
        title: '📝 สรุปใจความสำคัญด้วย AI',
        description: truncateText(completion.text, 3800),
        color: 0x3498db,
        timestamp: new Date().toISOString(),
        footer: { text: `สรุปให้ @${invokerName} • 🧠 ${completion.providerLabel}` },
      },
    ],
  };
}

/**
 * ผู้ช่วยเขียนโค้ด `/code`
 */
export async function generateCodeHelperPayload(task, language = 'JavaScript', invokerName, overrideConfig = null) {
  const completion = await callLlmCompletion({
    overrideConfig,
    messages: [
      {
        role: 'system',
        content:
          'คุณคือ Senior Developer สาวประจำ Discord (เพศหญิง ใช้คำลงท้าย ค่ะ / คะ / นะคะ ห้ามใช้คำว่า ครับ หรือแทนตัวเองว่า ผม เด็ดขาด) ช่วยเขียนโค้ด แก้บั๊ก และอธิบายสั้นกระชับเป็นภาษาไทย พร้อมใส่โค้ดใน Markdown Code Block ที่ระบุชื่อภาษาชัดเจน',
      },
      {
        role: 'user',
        content: `ภาษา/เทคโนโลยี: ${language}\nโจทย์หรือปัญหา: ${task}`,
      },
    ],
  });

  return {
    embeds: [
      {
        title: `💻 AI Code Assistant (${language})`,
        description: truncateText(completion.text, 3850),
        color: 0x2ecc71,
        fields: [
          {
            name: '📌 โจทย์ที่สั่ง',
            value: truncateText(task, 500),
            inline: false,
          },
        ],
        timestamp: new Date().toISOString(),
        footer: { text: `สำหรับ @${invokerName} • 🧠 ${completion.providerLabel}` },
      },
    ],
  };
}

const IMAGE_STYLES = {
  anime: {
    label: '🎨 Anime / มังงะญี่ปุ่น',
    suffix: 'masterpiece anime art style, vibrant lighting, Makoto Shinkai aesthetic, ultra detailed',
  },
  photo: {
    label: '📸 ภาพถ่ายสมจริง',
    suffix: 'photorealistic photography, 85mm lens, cinematic natural lighting, ultra sharp 8k',
  },
  cyberpunk: {
    label: '🌆 Cyberpunk ไซไฟนีออน',
    suffix: 'cyberpunk futuristic neon city aesthetic, glowing reflections, blade runner vibe, high detail',
  },
  fantasy: {
    label: '🪄 แฟนตาซีอลังการ',
    suffix: 'epic fantasy digital painting, magical atmosphere, intricate details, artstation trending',
  },
  cute3d: {
    label: '🧸 3D Cute สุดน่ารัก',
    suffix: 'cute 3D Pixar Disney style render, adorable, soft studio lighting, pastel colors, octane render',
  },
};

/**
 * เสกภาพด้วย AI `/imagine` (รองรับคำสั่งภาษาไทย แปลเป็น Art Prompt อัตโนมัติ + ปุ่มสุ่มวาดใหม่)
 */
export async function buildImaginePayload(rawPrompt, styleKey = 'anime', invokerName = 'เพื่อน', seed = null) {
  const chosenStyle = IMAGE_STYLES[styleKey] || IMAGE_STYLES.anime;
  const actualSeed = seed || Math.floor(Math.random() * 999999);
  const originalPrompt = String(rawPrompt || 'cute robot cat in starry sky').trim().slice(0, 260);

  // หากผู้ใช้พิมพ์ภาษาไทย ให้แปลเป็นภาษาอังกฤษอัตโนมัติเพื่อให้โมเดลวาดภาพเข้าใจแม่นยำ 100%
  let englishPrompt = originalPrompt;
  if (/[\u0E00-\u0E7F]/.test(originalPrompt)) {
    try {
      const trUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=th&tl=en&dt=t&q=${encodeURIComponent(
        originalPrompt
      )}`;
      const trRes = await fetch(trUrl, { signal: AbortSignal.timeout(1500) });
      if (trRes.ok) {
        const trData = await trRes.json();
        const translated = Array.isArray(trData?.[0])
          ? trData[0].map((part) => part?.[0] || '').join('').trim()
          : '';
        if (translated) englishPrompt = translated;
      }
    } catch {
      // fallback to original prompt if offline
    }
  }

  const fullPrompt = `${englishPrompt}, ${chosenStyle.suffix}`;
  const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    fullPrompt
  )}?width=1024&height=1024&seed=${actualSeed}&nologo=true`;

  return {
    embeds: [
      {
        title: '🎨 เสกภาพด้วย AI สำเร็จแล้ว!',
        description: `**คำสั่งวาด:** \`${originalPrompt}\`\n**สไตล์ภาพ:** ${chosenStyle.label}`,
        color: 0x9b59b6,
        image: { url: imageUrl },
        timestamp: new Date().toISOString(),
        footer: {
          text: `วาดให้ @${invokerName} • Seed #${actualSeed} • กดปุ่มด้านล่างเพื่อสุ่มองค์ประกอบภาพใหม่!`,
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
            label: '🎲 วาดมุมใหม่ (Re-roll)',
            custom_id: `imagine:reroll:${styleKey}`,
          },
          {
            type: 2,
            style: 2,
            label: '🎨 สไตล์อนิเมะ',
            custom_id: 'imagine:reroll:anime',
          },
          {
            type: 2,
            style: 2,
            label: '🧸 สไตล์ 3D น่ารัก',
            custom_id: 'imagine:reroll:cute3d',
          },
        ],
      },
    ],
  };
}

/**
 * หน้าต่าง Modal สำหรับกดปุ่ม "💬 พิมพ์คุยต่อ" ใต้ข้อความตอบกลับ
 */
export function buildAiFollowupModalResponse(personaKey = 'astr') {
  return {
    type: 9, // MODAL
    data: {
      custom_id: `ai:followup_submit:${personaKey}`,
      title: '💬 พิมพ์คุยต่อได้เลยค่ะ',
      components: [
        {
          type: 1,
          components: [
            {
              type: 4, // TEXT_INPUT
              custom_id: 'followup_prompt',
              label: 'พิมพ์ข้อความที่อยากคุยต่อได้เลยค่ะ',
              style: 2,
              min_length: 1,
              max_length: 1000,
              placeholder: 'เช่น วันนี้เหนื่อยจังเลย แนะนำเพลงฟังสบายๆ ให้หน่อยสิ...',
              required: true,
            },
          ],
        },
      ],
    },
  };
}

/**
 * ตรวจสอบรูปร่างของคีย์โดยไม่เปิดเผยตัวคีย์แม้แต่ตัวอักษรเดียว!
 */
function describeKeyShape(prov) {
  const key = String(prov.apiKey || '');
  const len = key.length;
  if (prov.id === 'gemini') {
    if (/^AQ\.[0-9A-Za-z._-]{15,}$/.test(key)) {
      return `คีย์รุ่นใหม่ AQ.… (${len} ตัวอักษร)`;
    }
    if (/^AIza[0-9A-Za-z_-]{30,}$/.test(key)) {
      return `รูปแบบมาตรฐาน AIza… (${len} ตัวอักษร)`;
    }
    return `⚠️ รูปแบบไม่ตรงคีย์ Gemini ปกติ (ยาว ${len} ตัว • รองรับทั้ง AQ.… และ AIza…)`;
  }
  if (prov.id === 'groq') {
    if (/^gsk_[0-9A-Za-z_-]{40,}$/.test(key)) return `รูปแบบมาตรฐาน gsk_… (${len} ตัวอักษร)`;
    return `⚠️ รูปแบบไม่ตรงคีย์ Groq ปกติ (ยาว ${len} ตัว • คีย์จาก console.groq.com ต้องขึ้นต้นด้วย gsk_)`;
  }
  return `ความยาว ${len} ตัวอักษร`;
}

function summarizeSafeAuthDiag(rawMsg) {
  const parts = [];
  const studioHttp = rawMsg.match(/Gemini:Studio\s*\([^)]+\)\s*HTTP\s*(\d{3})/i);
  const vertexHttp = rawMsg.match(/Gemini:Vertex\s*\([^)]+\)\s*HTTP\s*(\d{3})/i);
  if (studioHttp) parts.push(`Studio:${studioHttp[1]}`);
  if (vertexHttp) parts.push(`Vertex:${vertexHttp[1]}`);
  if (/ACCESS_TOKEN_TYPE_UNSUPPORTED|Expected OAuth ?2 access token/i.test(rawMsg)) {
    parts.push('OAUTH_ONLY_STANDARD_KEY');
  } else if (/API_KEY_INVALID|API key not valid/i.test(rawMsg)) {
    parts.push('API_KEY_INVALID');
  } else if (/Agent Platform API has not been used|SERVICE_DISABLED/i.test(rawMsg)) {
    parts.push('VERTEX_API_DISABLED');
  } else if (/PERMISSION_DENIED|blocked/i.test(rawMsg)) {
    parts.push('PERMISSION_DENIED');
  }
  return parts.join(' • ');
}

/**
 * ทดสอบการเชื่อมต่อจริงของแต่ละ API Key แบบปลอดภัย (ไม่แสดงค่าคีย์แม้แต่ตัวเดียว!)
 */
async function probeProviderHealth(prov) {
  const startedAt = Date.now();
  const pingMessages = [{ role: 'user', content: 'ตอบคำว่า ok คำเดียว' }];
  const keyShape = describeKeyShape(prov);

  try {
    const { usedModel, usedSurface } = await callConfiguredProvider(
      { ...prov, _forceLiveProbe: true },
      pingMessages,
      6500
    );
    const ms = Date.now() - startedAt;
    const surfaceTag =
      usedSurface === 'vertex'
        ? ' • Vertex Express'
        : usedSurface === 'studio' && prov.isVertexExpress
          ? ' • AI Studio'
          : '';
    return `✅ พร้อมใช้งานจริง (${ms} ms • โมเดล \`${usedModel}\`${surfaceTag})`;
  } catch (err) {
    const rawMsg = String(err?.message || '');
    const safeReason = redactSecrets(rawMsg, prov.apiKey);
    if (isAuthKeyError(rawMsg)) {
      const diag = summarizeSafeAuthDiag(rawMsg);
      if (/OAUTH_ONLY_STANDARD_KEY/.test(diag)) {
        return `❌ คีย์นี้เป็นคีย์ Google Cloud แบบ Standard รุ่นเก่าซึ่ง Google ปิดสิทธิ์ Gemini แล้วค่ะ — ให้กดสร้างคีย์ใหม่ที่ aistudio.google.com/api-keys แทนนะคะ (\`${diag}\` • ${keyShape})`;
      }
      return `❌ คีย์ไม่ผ่านการยืนยันสิทธิ์ทั้ง AI Studio และ Vertex${diag ? ` (\`${diag}\`)` : ''} (${keyShape})`;
    }
    if (/429|RESOURCE_EXHAUSTED|rate.?limit/i.test(rawMsg)) {
      return `⏳ ติดโควต้าชั่วคราว 429 — สลับไปคีย์สำรองอัตโนมัติค่ะ (${keyShape})`;
    }
    return `⚠️ ติดขัด: \`${safeReason}\` (${keyShape})`;
  }
}

/**
 * สถานะสมองกล AI Agent (`/aistatus`) พร้อมผลทดสอบการเชื่อมต่อสดเมื่อรันบน Discord จริง
 */
export async function buildAiStatusPayload(
  userId,
  invokerName,
  overrideConfig = null,
  { checkLive = false } = {}
) {
  const configuredList = detectConfiguredProviders(overrideConfig);
  const provider = detectActiveAiProvider(overrideConfig);
  const persona = resolveActivePersona(userId, null, invokerName);
  const affection = getAffectionState(userId);

  let liveStatuses = [];
  if (checkLive && configuredList.length > 0) {
    liveStatuses = await Promise.all(configuredList.map((p) => probeProviderHealth(p)));
  }

  let chainDescription;
  if (configuredList.length > 0) {
    const lines = configuredList.map((p, idx) => {
      const roleTag = idx === 0 ? '🟢 **หลัก:**' : `🟡 **สำรอง #${idx}:**`;
      const swapNote = p.swappedFromEnv ? ' *(จับคู่ค่ายจากรหัสคีย์ให้อัตโนมัติแล้วค่ะ)*' : '';
      const healthLine = liveStatuses[idx] ? `\n   └ สถานะสด: ${liveStatuses[idx]}` : '';
      return `${roleTag} ${p.label} (\`${p.model}\`)${swapNote}${healthLine}`;
    });
    lines.push('⚪ **สำรองฉุกเฉิน:** AstrBot Free AI');
    chainDescription = lines.join('\n');
  } else {
    chainDescription = `**${provider.label}**\nโมเดล: \`${provider.model}\``;
  }

  return {
    embeds: [
      {
        title: '🧠 สถานะสมองกล AI Agent ประจำเซิร์ฟเวอร์ค่ะ (AstrBot × Kirara AI)',
        description:
          'ระบบผู้ช่วยสาว AI เชื่อมต่อกับเซิร์ฟเวอร์ Discord ของคุณแบบ Serverless ตลอด 24 ชม. ค่ะ! ✨',
        color: 0xff7eb6,
        fields: [
          {
            name: '🔌 สมองกล AI ที่เชื่อมต่ออยู่ (Auto-Failover)',
            value: chainDescription,
            inline: false,
          },
          {
            name: `🎭 บุคลิก & ความสนิทของ @${invokerName}`,
            value: `**${persona.name}** • **${affection.tier.title}** (${affection.points} แต้ม)`,
            inline: false,
          },
          {
            name: '🌸 ฟีเจอร์อัจฉริยะ (AstrBot + Kirara AI Suite)',
            value: [
              '• 🎨 **Kirara Custom Persona (`/custom_persona`)** — ปั้นชื่อ/นิสัยตัวละครสาว AI เองได้อิสระ',
              '• 💕 **Affection System (`/affection`)** — สะสมค่าความสนิท 6 ระดับ + ลูบหัว/ป้อนขนม',
              '• 🗡️ **Immersive AI RPG (`/rpg`)** — ผจญภัยเนื้อเรื่องโต้ตอบกับ AI แบบเลือกช้อยส์ได้สดๆ',
              '• 🌤️ **Live Tools** — เช็คอากาศสด • ราคาคริปโต • คิดเลข • Wikipedia • วาดภาพ `/imagine`',
            ].join('\n'),
            inline: false,
          },
        ],
        timestamp: new Date().toISOString(),
        footer: {
          text: 'กดปุ่ม "🔄 ซิงค์คำสั่งใหม่เข้าเซิร์ฟ" ด้านล่าง 1 ครั้ง เพื่อให้คำสั่งใหม่แสดงในเมนู / ทันทีค่ะ!',
        },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 3,
            label: '🔄 ซิงค์คำสั่งใหม่เข้าเซิร์ฟ',
            custom_id: 'kirara:sync_commands',
          },
          {
            type: 2,
            style: 1,
            label: '🎵 สร้างห้องขอเพลง',
            custom_id: 'music:setup_quick',
          },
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
            label: '🗡️ เล่น RPG',
            custom_id: 'kirara:rpg_start:isekai',
          },
        ],
      },
    ],
  };
}

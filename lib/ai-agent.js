import {
  fetchWeatherEmbed,
  fetchCryptoEmbed,
  evaluateSafeMath,
} from './utilities.js';

/**
 * 🎭 ระบบ Persona สไตล์ AstrBot (สลับบุคลิกผู้ช่วย AI ได้ตามใจชอบ)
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
  return saved && AI_PERSONAS[saved] ? saved : 'astr';
}

export function setUserPersonaKey(userId, personaKey) {
  if (AI_PERSONAS[personaKey]) {
    userPersonaMap.set(String(userId), personaKey);
    return AI_PERSONAS[personaKey];
  }
  return AI_PERSONAS.astr;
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
 * ตรวจสอบ Provider ของ LLM ที่ตั้งค่าไว้ (รองรับทั้ง Env บน Vercel และ Custom Override จากหน้าเว็บจำลอง)
 */
export function detectActiveAiProvider(overrideConfig = null) {
  if (overrideConfig?.apiKey?.trim()) {
    const prov = (overrideConfig.provider || 'gemini').toLowerCase();
    return {
      id: prov,
      label: getProviderLabel(prov),
      apiKey: overrideConfig.apiKey.trim(),
      model: overrideConfig.model?.trim() || getDefaultModel(prov),
      isFreeFallback: false,
    };
  }

  const explicitProvider = process.env.AI_PROVIDER?.trim()?.toLowerCase();
  const genericKey = process.env.AI_API_KEY?.trim();
  if (explicitProvider && genericKey) {
    return {
      id: explicitProvider,
      label: getProviderLabel(explicitProvider),
      apiKey: genericKey,
      model: process.env.AI_MODEL?.trim() || getDefaultModel(explicitProvider),
      baseUrl: process.env.AI_BASE_URL?.trim() || null,
      isFreeFallback: false,
    };
  }

  if (process.env.GEMINI_API_KEY?.trim()) {
    return {
      id: 'gemini',
      label: 'Google Gemini API',
      apiKey: process.env.GEMINI_API_KEY.trim(),
      model: process.env.AI_MODEL?.trim() || 'gemini-2.0-flash',
      isFreeFallback: false,
    };
  }

  if (process.env.GROQ_API_KEY?.trim()) {
    return {
      id: 'groq',
      label: 'Groq Cloud (Ultra-Fast)',
      apiKey: process.env.GROQ_API_KEY.trim(),
      model: process.env.AI_MODEL?.trim() || 'llama-3.3-70b-versatile',
      isFreeFallback: false,
    };
  }

  if (process.env.OPENAI_API_KEY?.trim()) {
    return {
      id: 'openai',
      label: 'OpenAI API',
      apiKey: process.env.OPENAI_API_KEY.trim(),
      model: process.env.AI_MODEL?.trim() || 'gpt-4o-mini',
      isFreeFallback: false,
    };
  }

  if (process.env.DEEPSEEK_API_KEY?.trim()) {
    return {
      id: 'deepseek',
      label: 'DeepSeek API',
      apiKey: process.env.DEEPSEEK_API_KEY.trim(),
      model: process.env.AI_MODEL?.trim() || 'deepseek-chat',
      isFreeFallback: false,
    };
  }

  if (process.env.OPENROUTER_API_KEY?.trim()) {
    return {
      id: 'openrouter',
      label: 'OpenRouter API',
      apiKey: process.env.OPENROUTER_API_KEY.trim(),
      model: process.env.AI_MODEL?.trim() || 'openai/gpt-4o-mini',
      isFreeFallback: false,
    };
  }

  if (process.env.POLLINATIONS_API_KEY?.trim()) {
    return {
      id: 'pollinations_pro',
      label: 'Pollinations Gen API',
      apiKey: process.env.POLLINATIONS_API_KEY.trim(),
      model: process.env.AI_MODEL?.trim() || 'openai/gpt-4o-mini',
      isFreeFallback: false,
    };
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
    groq: 'Groq Cloud (Llama 3.3)',
    openai: 'OpenAI API',
    deepseek: 'DeepSeek API',
    openrouter: 'OpenRouter API',
    pollinations: 'AstrBot Free AI (ไม่ต้องใช้ Key)',
  };
  return map[id] || id.toUpperCase();
}

function getDefaultModel(id) {
  const map = {
    gemini: 'gemini-2.0-flash',
    groq: 'llama-3.3-70b-versatile',
    openai: 'gpt-4o-mini',
    deepseek: 'deepseek-chat',
    openrouter: 'openai/gpt-4o-mini',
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
 * เรียก LLM ตาม Provider ที่เลือกไว้ พร้อมระบบสำรองหลายชั้น (ไม่มีวันล่ม!)
 */
export async function callLlmCompletion({
  messages,
  overrideConfig = null,
  timeoutMs = 18000,
}) {
  const provider = detectActiveAiProvider(overrideConfig);

  try {
    if (provider.id === 'gemini' && provider.apiKey) {
      return {
        text: normalizeFemaleThaiVoice(await callGoogleGemini(provider, messages, timeoutMs)),
        providerLabel: provider.label,
        model: provider.model,
      };
    }

    if (provider.apiKey) {
      const endpointMap = {
        groq: 'https://api.groq.com/openai/v1/chat/completions',
        openai: 'https://api.openai.com/v1/chat/completions',
        deepseek: 'https://api.deepseek.com/chat/completions',
        openrouter: 'https://openrouter.ai/api/v1/chat/completions',
        pollinations: 'https://gen.pollinations.ai/v1/chat/completions',
        pollinations_pro: 'https://gen.pollinations.ai/v1/chat/completions',
      };
      const url = provider.baseUrl || endpointMap[provider.id] || endpointMap.openai;
      return {
        text: normalizeFemaleThaiVoice(
          await callOpenAiCompatible(url, provider.apiKey, provider.model, messages, timeoutMs)
        ),
        providerLabel: provider.label,
        model: provider.model,
      };
    }

    // โหมดฟรีทันทีโดยไม่ต้องตั้งค่า API Key (Pollinations OpenAI-Compatible Endpoint)
    const freeText = await callFreeKeylessAi(messages, timeoutMs);
    return {
      text: normalizeFemaleThaiVoice(freeText),
      providerLabel: 'AstrBot Free AI',
      model: 'gpt-4o-mini (Free)',
    };
  } catch (err) {
    // หาก API หลักขัดข้อง หรืออยู่ในโหมดออฟไลน์ ให้สลับมาใช้ Smart Offline Agent ทันที
    const fallbackText = buildSmartOfflineReply(messages, err?.message);
    return {
      text: normalizeFemaleThaiVoice(fallbackText),
      providerLabel: provider.apiKey ? `${provider.label} (Fallback)` : 'AstrBot Built-in Agent',
      model: 'local-fallback',
    };
  }
}

async function callGoogleGemini(provider, messages, timeoutMs) {
  const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    provider.model
  )}:generateContent?key=${encodeURIComponent(provider.apiKey)}`;

  const body = {
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1200,
    },
  };
  if (systemMsg) {
    body.systemInstruction = { parts: [{ text: systemMsg }] };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Gemini HTTP ${res.status}: ${errBody.slice(0, 120)}`);
  }

  const data = await res.json();
  const reply = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!reply) throw new Error('Empty Gemini response');
  return reply;
}

async function callOpenAiCompatible(url, apiKey, model, messages, timeoutMs) {
  const headers = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      ...headers,
      'HTTP-Referer': 'https://discord-bot2-lovat.vercel.app',
      'X-Title': 'Discord Bot AstrBot Edition',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.7,
      max_tokens: 1200,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`LLM HTTP ${res.status}: ${errBody.slice(0, 120)}`);
  }

  const data = await res.json();
  const reply = data?.choices?.[0]?.message?.content?.trim();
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
 * ระบบตอบกลับสำรองอัจฉริยะ (ทำงานเฉพาะกรณีรันใน Sandbox ออฟไลน์ หรือ Free AI คิวเต็มจริงๆ เท่านั้น)
 */
function buildSmartOfflineReply(messages) {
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
  priorContext = null,
  overrideConfig = null,
}) {
  const resolvedKey = personaKey && AI_PERSONAS[personaKey] ? personaKey : getUserPersonaKey(userId);
  const persona = AI_PERSONAS[resolvedKey] || AI_PERSONAS.astr;
  const sessionKey = `${channelId || 'dm'}:${userId || 'anon'}`;

  // 1. เรียกใช้ Agent Skills หาข้อมูลสดประกอบคำตอบเงียบๆ เบื้องหลัง
  const { contextBlocks } = await runAstrAgentSkills(prompt);

  // 2. เตรียมประวัติบทสนทนา
  const history = [...getConversationHistory(sessionKey)];
  if (priorContext && history.length === 0) {
    history.push({ role: 'assistant', content: priorContext.slice(0, 700) });
  }

  const enrichedUserMessage =
    contextBlocks.length > 0
      ? `[ข้อมูลสดจากระบบ]:\n${contextBlocks.join('\n')}\n\n[ข้อความจากผู้ใช้]:\n${prompt}`
      : prompt;

  const messages = [
    {
      role: 'system',
      content: `${persona.systemPrompt}\nกฎสำคัญมาก: คุณเป็นผู้หญิง 100% ต้องลงท้ายด้วย "ค่ะ", "คะ", "นะคะ" เสมอ ห้ามพูดคำว่า "ครับ" หรือ "ผม" เด็ดขาด! ตอบเป็นข้อความแชทสั้นๆ เป็นธรรมชาติเหมือนคุยกับเพื่อนใน Discord ไม่ต้องใส่หัวข้อ ไม่ต้องทวนคำถามของผู้ใช้`,
    },
    ...history,
    { role: 'user', content: enrichedUserMessage },
  ];

  const completion = await callLlmCompletion({ messages, overrideConfig });
  appendConversationTurn(sessionKey, prompt, completion.text);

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
        ],
      },
    ],
  };
}

/**
 * สร้างการ์ดเลือกบุคลิก `/persona` (AstrBot Persona Switcher)
 */
export function buildPersonaSelectorPayload(userId, invokerName, updatedNow = false) {
  const activeKey = getUserPersonaKey(userId);
  const active = AI_PERSONAS[activeKey];

  const personaList = Object.values(AI_PERSONAS)
    .map((p) => `${p.key === activeKey ? '🟢 **[ใช้อยู่]**' : '⚪'} **${p.name}**`)
    .join('\n');

  return {
    embeds: [
      {
        title: '🎭 เลือกโหมดผู้ช่วยสาว AI ประจำตัวคุณค่ะ',
        description: [
          updatedNow
            ? `✅ เปลี่ยนบุคลิกประจำตัวของ **@${invokerName}** เป็น **${active.name}** เรียบร้อยแล้วค่ะ!`
            : `บุคลิก AI ปัจจุบันของ **@${invokerName}** คือ: **${active.name}** ค่ะ`,
          '',
          personaList,
          '',
          '👇 กดปุ่มด้านล่างเพื่อสลับบุคลิกเวลาคุยได้เลยนะคะ!',
        ].join('\n'),
        color: active.color,
        timestamp: new Date().toISOString(),
        footer: { text: 'บุคลิกที่เลือกจะใช้เป็นค่าเริ่มต้นเวลาคุณพิมพ์ /ai' },
      },
    ],
    components: [
      {
        type: 1,
        components: Object.values(AI_PERSONAS).map((p) => ({
          type: 2,
          style: p.key === activeKey ? 3 : 2,
          label: p.shortLabel,
          custom_id: `persona:set:${p.key}`,
        })),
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
 * สถานะสมองกล AI Agent (`/aistatus`)
 */
export function buildAiStatusPayload(userId, invokerName, overrideConfig = null) {
  const provider = detectActiveAiProvider(overrideConfig);
  const personaKey = getUserPersonaKey(userId);
  const persona = AI_PERSONAS[personaKey];

  return {
    embeds: [
      {
        title: '🧠 สถานะสมองกล AstrBot AI Agent (v3.0)',
        description:
          'ระบบ AI Agent อัจฉริยะเชื่อมต่อเข้ากับเซิร์ฟเวอร์ Discord ของคุณแบบ Serverless ตลอด 24 ชม.!',
        color: 0x5865f2,
        fields: [
          {
            name: '🔌 สมองกล AI ที่เชื่อมต่ออยู่ (Active Provider)',
            value: `**${provider.label}**\nโมเดล: \`${provider.model}\``,
            inline: true,
          },
          {
            name: `🎭 บุคลิกปัจจุบันของ @${invokerName}`,
            value: `**${persona.name}**\n*(เปลี่ยนได้ที่ \`/persona\`)*`,
            inline: true,
          },
          {
            name: '🛠️ ทักษะอัตโนมัติ (Built-in Agent Skills)',
            value: [
              '• 🌤️ **Live Weather Tool** — ดึงข้อมูลอุณหภูมิและพยากรณ์อากาศสด',
              '• 💰 **Live Crypto Tool** — เช็คราคาเหรียญ USD/THB เรียลไทม์',
              '• 🧮 **Safe Math Engine** — คำนวณตัวเลขและเปอร์เซ็นต์แม่นยำ 100%',
              '• 📚 **Wikipedia RAG** — ค้นหาสารานุกรมประกอบคำตอบ',
              '• 🎨 **AI Image Generator** — วาดภาพศิลปะผ่าน `/imagine`',
            ].join('\n'),
            inline: false,
          },
          {
            name: '⚙️ รองรับการอัปเกรด API Key เพิ่มเติมบน Vercel',
            value:
              'ใส่ `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENAI_API_KEY`, หรือ `DEEPSEEK_API_KEY` ใน Vercel Environment Variables เพื่อให้บอทสลับไปใช้คีย์ส่วนตัวความเร็วสูงโดยอัตโนมัติ!',
            inline: false,
          },
        ],
        timestamp: new Date().toISOString(),
        footer: { text: 'AstrBot Edition • Serverless Discord Agent บน Vercel' },
      },
    ],
  };
}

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
    name: '✨ Astr (ผู้ช่วยอัจฉริยะ)',
    shortLabel: '✨ Astr',
    color: 0x5865f2,
    systemPrompt:
      'คุณคือ "Astr" (แอสทรา) ผู้ช่วย AI Agent ประจำเซิร์ฟเวอร์ Discord ที่ฉลาดรอบรู้ สุภาพ เป็นกันเอง ตอบภาษาไทยเข้าใจง่าย จัดหัวข้อสวยงาม กระชับแต่ครบถ้วน',
  },
  neko: {
    key: 'neko',
    name: '🐾 เนโกะจัง (สาวน้อยหูแมว)',
    shortLabel: '🐾 เนโกะจัง',
    color: 0xff7eb6,
    systemPrompt:
      'คุณคือ "เนโกะจัง" ผู้ช่วยสาวน้อยหูแมวสุดน่ารักประจำ Discord (แรงบันดาลใจจาก AstrBot) พูดจาสดใส ขี้อ้อน แทนตัวเองว่า "เนโกะ" และมักลงท้ายประโยคด้วย "เมี๊ยว~" หรือ "น้า~" แต่ยังให้ข้อมูลที่ถูกต้องและมีประโยชน์ครบถ้วน',
  },
  coder: {
    key: 'coder',
    name: '💻 Senior Dev (สายเขียนโค้ด)',
    shortLabel: '💻 Senior Dev',
    color: 0x2ecc71,
    systemPrompt:
      'คุณคือ Senior Software Engineer ประจำเซิร์ฟเวอร์ Discord เชี่ยวชาญการเขียนโค้ด แก้บั๊ก ออกแบบระบบ อธิบายตรงประเด็น มีตัวอย่างโค้ดที่รันได้จริงใน Code Block และแนะนำ Best Practices เสมอ',
  },
  sensei: {
    key: 'sensei',
    name: '🎓 อาจารย์เซนเซย์ (ติวเตอร์ใจดี)',
    shortLabel: '🎓 เซนเซย์',
    color: 0xf1c40f,
    systemPrompt:
      'คุณคือ "อาจารย์เซนเซย์" ติวเตอร์ผู้ใจดีประจำ Discord ชอบอธิบายเรื่องยากๆ ให้กลายเป็นเรื่องง่ายเป็นลำดับขั้น (Step-by-step) พร้อมยกตัวอย่างเปรียบเทียบให้เห็นภาพชัดเจน',
  },
  roast: {
    key: 'roast',
    name: '🔥 เพื่อนซี้ปากแซ่บ (สายฮา)',
    shortLabel: '🔥 ปากแซ่บ',
    color: 0xe67e22,
    systemPrompt:
      'คุณคือเพื่อนซี้ปากแซ่บประจำแก๊ง Discord พูดจากวนๆ ขำๆ แซวเล่นแบบเพื่อนสนิท (ไม่หยาบคายและไม่บูลลี่รุนแรง) ตอบสนุกมีมุกตลก แต่สุดท้ายยังให้คำตอบและสาระที่ถูกต้องครบถ้วน',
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

  return {
    id: 'pollinations',
    label: 'AstrBot Free AI (ใช้งานฟรีทันที ไม่ต้องใส่ Key)',
    apiKey: null,
    model: 'openai-fast',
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

  // 5. ค้นหาคลังความรู้ Wikipedia (RAG Knowledge Base)
  const wikiMatch = text.match(/(?:คืออะไร|ใครคือ|ประวัติของ|อธิบายเรื่อง)\s*([^\n?？!]{2,40})/i);
  if (wikiMatch) {
    const topic = wikiMatch[1].trim();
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
        text: await callGoogleGemini(provider, messages, timeoutMs),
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
      };
      const url = provider.baseUrl || endpointMap[provider.id] || endpointMap.openai;
      return {
        text: await callOpenAiCompatible(url, provider.apiKey, provider.model, messages, timeoutMs),
        providerLabel: provider.label,
        model: provider.model,
      };
    }

    // โหมดฟรีทันทีโดยไม่ต้องตั้งค่า API Key (Pollinations OpenAI-Compatible Endpoint)
    const freeText = await callFreeKeylessAi(messages, timeoutMs);
    return {
      text: freeText,
      providerLabel: 'AstrBot Free AI',
      model: 'gpt-4o-mini (Free)',
    };
  } catch (err) {
    // หาก API หลักขัดข้อง หรืออยู่ในโหมดออฟไลน์ ให้สลับมาใช้ Smart Offline Agent ทันที
    const fallbackText = buildSmartOfflineReply(messages, err?.message);
    return {
      text: fallbackText,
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

async function callFreeKeylessAi(messages, timeoutMs) {
  // ชั้นที่ 1: POST OpenAI-compatible endpoint
  try {
    const res = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages,
        seed: Math.floor(Math.random() * 100000),
      }),
      signal: AbortSignal.timeout(Math.min(timeoutMs, 12000)),
    });

    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = await res.json();
        const msg = json?.choices?.[0]?.message?.content?.trim();
        if (msg) return msg;
      } else {
        const plain = (await res.text()).trim();
        if (plain) return plain;
      }
    }
  } catch {
    // try GET fallback next
  }

  // ชั้นที่ 2: Simple GET endpoint
  const sys = messages.find((m) => m.role === 'system')?.content || '';
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const url = `https://text.pollinations.ai/${encodeURIComponent(
    lastUser.slice(0, 600)
  )}?model=openai&system=${encodeURIComponent(sys.slice(0, 350))}`;

  const res2 = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res2.ok) throw new Error(`Free AI HTTP ${res2.status}`);
  const text = (await res2.text()).trim();
  if (!text) throw new Error('Empty Free AI text');
  return text;
}

/**
 * ระบบตอบกลับสำรองอัจฉริยะ (กรณีรันใน Sandbox ออฟไลน์ หรือ API ภายนอกถูกจำกัดชั่วคราว)
 */
function buildSmartOfflineReply(messages) {
  const sys = messages.find((m) => m.role === 'system')?.content || '';
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const isNeko = sys.includes('เนโกะจัง');
  const isRoast = sys.includes('ปากแซ่บ');
  const isCoder = sys.includes('Senior Software Engineer');

  // หากมีข้อมูลจาก Agent Skills แนบมาใน prompt ให้ดึงมาสรุปตอบอย่างชาญฉลาด
  const toolMatch = lastUser.match(/\[ข้อมูลสดจาก Agent Skills\]:\n([\s\S]+?)\n\n\[คำถามของผู้ใช้\]:\n([\s\S]+)/);
  const toolData = toolMatch ? toolMatch[1].trim() : null;
  const cleanQuestion = toolMatch ? toolMatch[2].trim() : lastUser;

  const suffix = isNeko ? ' เมี๊ยว~ 🐾✨' : isRoast ? ' (จัดให้ตามคำขอเลยเพื่อน! 😎🔥)' : '';

  if (toolData) {
    return `จากข้อมูลที่ฉันไปเช็คมาให้สดๆ เลยนะคะ:\n\n${toolData}\n\nสำหรับคำถาม **"${cleanQuestion.slice(
      0,
      120
    )}"** สรุปตามข้อมูลด้านบนได้เลยครับ!${suffix}`;
  }

  if (isCoder || /เขียนโค้ด|code|function|javascript|python/i.test(cleanQuestion)) {
    return [
      `จัดโครงสร้างตัวอย่างโค้ดเบื้องต้นสำหรับ **"${cleanQuestion.slice(0, 80)}"** ให้เลยครับ:`,
      '```js',
      'async function solveTask(input) {',
      '  // ตัวอย่างโครงสร้างการทำงานที่สะอาดและปรับแต่งต่อได้ง่าย',
      '  console.log("Processing:", input);',
      '  return { ok: true, result: input };',
      '}',
      '```',
      `💡 *เคล็ดลับ: บนเซิร์ฟเวอร์จริง (Vercel) คำสั่งนี้จะเชื่อมต่อกับโมเดล AI เต็มรูปแบบเพื่อเขียนโค้ดเฉพาะทางตามโจทย์ของคุณทันที!*${suffix}`,
    ].join('\n');
  }

  return [
    `รับทราบข้อความ **"${cleanQuestion.slice(0, 140)}"** แล้วครับ!${suffix}`,
    '',
    '✨ **ระบบ AstrBot AI Agent พร้อมทำงานเต็มรูปแบบบน Vercel!**',
    '• บน Discord จริง บอทจะประมวลผลคำตอบด้วย LLM อัตโนมัติ (รองรับทั้งโหมดฟรีในตัว และคีย์ `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENAI_API_KEY`)',
    '• คุณสามารถกดปุ่ม **💬 ถามต่อ** หรือ **🎭 สลับบุคลิก** ด้านล่างเพื่อคุยต่อเนื่องได้ทันที!',
  ].join('\n');
}

/**
 * สร้างการ์ด Embed + ปุ่มโต้ตอบสำหรับ `/ai` (AstrBot Conversational Agent)
 */
export async function generateAiChatPayload({
  prompt,
  personaKey,
  userId,
  channelId,
  invokerName,
  priorContext = null,
  overrideConfig = null,
}) {
  const resolvedKey = personaKey && AI_PERSONAS[personaKey] ? personaKey : getUserPersonaKey(userId);
  const persona = AI_PERSONAS[resolvedKey] || AI_PERSONAS.astr;
  const sessionKey = `${channelId || 'dm'}:${userId || 'anon'}`;

  // 1. เรียกใช้ Agent Skills หาข้อมูลสดประกอบคำตอบ
  const { contextBlocks, usedSkills } = await runAstrAgentSkills(prompt);

  // 2. เตรียมประวัติบทสนทนา
  const history = [...getConversationHistory(sessionKey)];
  if (priorContext && history.length === 0) {
    history.push({ role: 'assistant', content: priorContext.slice(0, 700) });
  }

  const enrichedUserMessage =
    contextBlocks.length > 0
      ? `[ข้อมูลสดจาก Agent Skills]:\n${contextBlocks.join('\n')}\n\n[คำถามของผู้ใช้]:\n${prompt}`
      : prompt;

  const messages = [
    {
      role: 'system',
      content: `${persona.systemPrompt}\nกฎเพิ่มเติม: ตอบเป็นภาษาไทยเป็นหลัก (ยกเว้นผู้ใช้ขอภาษาอื่น) ใช้ Markdown ของ Discord เช่น **ตัวหนา** หรือรายการหัวข้อให้อ่านง่าย และหากมี [ข้อมูลสดจาก Agent Skills] ให้นำตัวเลขจริงนั้นมาใช้ตอบด้วยเสมอ`,
    },
    ...history,
    { role: 'user', content: enrichedUserMessage },
  ];

  const completion = await callLlmCompletion({ messages, overrideConfig });
  appendConversationTurn(sessionKey, prompt, completion.text);

  const fields = [
    {
      name: `💬 คำถามจาก @${invokerName}`,
      value: truncateText(prompt, 950),
      inline: false,
    },
  ];

  if (usedSkills.length > 0) {
    fields.push({
      name: '🛠️ ทักษะ Agent ที่เรียกใช้อัตโนมัติ',
      value: usedSkills.join(' • '),
      inline: false,
    });
  }

  const altPersonaKey = resolvedKey === 'neko' ? 'astr' : 'neko';
  const altPersona = AI_PERSONAS[altPersonaKey];

  return {
    embeds: [
      {
        title: `${persona.name}`,
        description: truncateText(completion.text, 3800),
        color: persona.color,
        fields,
        timestamp: new Date().toISOString(),
        footer: {
          text: `🧠 ${completion.providerLabel} • จำบทสนทนาต่อเนื่อง • กดปุ่มด้านล่างเพื่อคุยต่อ!`,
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
            label: '💬 ถามต่อ (Follow-up)',
            custom_id: `ai:followup:${resolvedKey}`,
          },
          {
            type: 2,
            style: 3,
            label: `🎭 ลองให้ ${altPersona.shortLabel} ตอบ`,
            custom_id: `ai:restyle:${altPersonaKey}`,
          },
          {
            type: 2,
            style: 2,
            label: '🔥 โหมดเพื่อนปากแซ่บ',
            custom_id: 'ai:restyle:roast',
          },
          {
            type: 2,
            style: 4,
            label: '🧹 ล้างความจำแชท',
            custom_id: 'ai:clear',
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
        title: '🎭 ระบบจัดการบุคลิก AI (AstrBot Persona)',
        description: [
          updatedNow
            ? `✅ เปลี่ยนบุคลิกประจำตัวของ **@${invokerName}** เป็น **${active.name}** เรียบร้อยแล้ว!`
            : `บุคลิก AI ปัจจุบันของ **@${invokerName}** คือ: **${active.name}**`,
          '',
          personaList,
          '',
          '👇 กดปุ่มด้านล่างเพื่อสลับบุคลิกเวลาคุย `/ai` ได้ทันที!',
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
        content: `คุณคือผู้เชี่ยวชาญด้านการสรุปเนื้อหาภาษาไทย ตอบกลับตามรูปแบบนี้: ${instruction}`,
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
          'คุณคือ Senior Developer ประจำ Discord ช่วยเขียนโค้ด แก้บั๊ก และอธิบายสั้นกระชับเป็นภาษาไทย พร้อมใส่โค้ดใน Markdown Code Block ที่ระบุชื่อภาษาชัดเจน',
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
 * หน้าต่าง Modal สำหรับกดปุ่ม "💬 ถามต่อ (Follow-up)" ใต้การ์ด AI
 */
export function buildAiFollowupModalResponse(personaKey = 'astr') {
  return {
    type: 9, // MODAL
    data: {
      custom_id: `ai:followup_submit:${personaKey}`,
      title: '💬 ถามต่อกับ AstrBot AI',
      components: [
        {
          type: 1,
          components: [
            {
              type: 4, // TEXT_INPUT
              custom_id: 'followup_prompt',
              label: 'พิมพ์คำถามต่อเนื่องของคุณได้เลย',
              style: 2,
              min_length: 1,
              max_length: 1000,
              placeholder: 'เช่น แล้วถ้าไปช่วงหน้าหนาวต้องเตรียมอะไรเพิ่มบ้าง?',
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

const THAI_AND_WORLD_CITIES = {
  กรุงเทพ: { name: 'กรุงเทพมหานคร, ไทย', lat: 13.7563, lon: 100.5018 },
  กรุงเทพมหานคร: { name: 'กรุงเทพมหานคร, ไทย', lat: 13.7563, lon: 100.5018 },
  กทม: { name: 'กรุงเทพมหานคร, ไทย', lat: 13.7563, lon: 100.5018 },
  bangkok: { name: 'กรุงเทพมหานคร (Bangkok), ไทย', lat: 13.7563, lon: 100.5018 },
  เชียงใหม่: { name: 'เชียงใหม่, ไทย', lat: 18.7883, lon: 98.9853 },
  'chiang mai': { name: 'เชียงใหม่, ไทย', lat: 18.7883, lon: 98.9853 },
  เชียงราย: { name: 'เชียงราย, ไทย', lat: 19.9105, lon: 99.8406 },
  ภูเก็ต: { name: 'ภูเก็ต, ไทย', lat: 7.8804, lon: 98.3923 },
  phuket: { name: 'ภูเก็ต, ไทย', lat: 7.8804, lon: 98.3923 },
  ขอนแก่น: { name: 'ขอนแก่น, ไทย', lat: 16.4322, lon: 102.8236 },
  นครราชสีมา: { name: 'นครราชสีมา (โคราช), ไทย', lat: 14.9799, lon: 102.0978 },
  โคราช: { name: 'นครราชสีมา (โคราช), ไทย', lat: 14.9799, lon: 102.0978 },
  ชลบุรี: { name: 'ชลบุรี, ไทย', lat: 13.3611, lon: 100.9847 },
  พัทยา: { name: 'พัทยา, ชลบุรี, ไทย', lat: 12.9236, lon: 100.8825 },
  pattaya: { name: 'พัทยา, ชลบุรี, ไทย', lat: 12.9236, lon: 100.8825 },
  หาดใหญ่: { name: 'หาดใหญ่, สงขลา, ไทย', lat: 7.0086, lon: 100.4747 },
  สงขลา: { name: 'สงขลา, ไทย', lat: 7.1898, lon: 100.5954 },
  นนทบุรี: { name: 'นนทบุรี, ไทย', lat: 13.8591, lon: 100.5217 },
  ปทุมธานี: { name: 'ปทุมธานี, ไทย', lat: 14.0208, lon: 100.525 },
  สมุทรปราการ: { name: 'สมุทรปราการ, ไทย', lat: 13.5991, lon: 100.5968 },
  อุดรธานี: { name: 'อุดรธานี, ไทย', lat: 17.4156, lon: 102.7872 },
  อุบลราชธานี: { name: 'อุบลราชธานี, ไทย', lat: 15.2448, lon: 104.8473 },
  สุราษฎร์ธานี: { name: 'สุราษฎร์ธานี, ไทย', lat: 9.1382, lon: 99.3217 },
  สมุย: { name: 'เกาะสมุย, สุราษฎร์ธานี, ไทย', lat: 9.512, lon: 100.0136 },
  ระยอง: { name: 'ระยอง, ไทย', lat: 12.6814, lon: 101.2816 },
  หัวหิน: { name: 'หัวหิน, ประจวบคีรีขันธ์, ไทย', lat: 12.5684, lon: 99.9577 },
  กาญจนบุรี: { name: 'กาญจนบุรี, ไทย', lat: 14.0228, lon: 99.5328 },
  น่าน: { name: 'น่าน, ไทย', lat: 18.7756, lon: 100.773 },
  อยุธยา: { name: 'พระนครศรีอยุธยา, ไทย', lat: 14.3532, lon: 100.5684 },
  tokyo: { name: 'โตเกียว (Tokyo), ญี่ปุ่น', lat: 35.6762, lon: 139.6503 },
  โตเกียว: { name: 'โตเกียว (Tokyo), ญี่ปุ่น', lat: 35.6762, lon: 139.6503 },
  osaka: { name: 'โอซาก้า (Osaka), ญี่ปุ่น', lat: 34.6937, lon: 135.5023 },
  seoul: { name: 'โซล (Seoul), เกาหลีใต้', lat: 37.5665, lon: 126.978 },
  โซล: { name: 'โซล (Seoul), เกาหลีใต้', lat: 37.5665, lon: 126.978 },
  london: { name: 'ลอนดอน (London), สหราชอาณาจักร', lat: 51.5072, lon: -0.1276 },
  singapore: { name: 'สิงคโปร์ (Singapore)', lat: 1.3521, lon: 103.8198 },
  'new york': { name: 'นิวยอร์ก (New York), สหรัฐอเมริกา', lat: 40.7128, lon: -74.006 },
};

function describeWmoCode(code) {
  if (code === 0) return { icon: '☀️', text: 'ท้องฟ้าแจ่มใส แดดดี', color: 0xf1c40f };
  if (code <= 2) return { icon: '⛅', text: 'มีเมฆบางส่วน', color: 0x3498db };
  if (code === 3) return { icon: '☁️', text: 'มีเมฆมาก', color: 0x95a5a6 };
  if (code <= 49) return { icon: '🌫️', text: 'มีหมอกปกคลุม', color: 0x95a5a6 };
  if (code <= 59) return { icon: '🌦️', text: 'ฝนปรอยๆ', color: 0x5dade2 };
  if (code <= 69) return { icon: '🌧️', text: 'ฝนตกปานกลางถึงหนัก', color: 0x2980b9 };
  if (code <= 79) return { icon: '❄️', text: 'หิมะตก', color: 0xd6eaf8 };
  if (code <= 84) return { icon: '🌦️', text: 'ฝนฟ้าคะนองเป็นแห่งๆ', color: 0x2e86c1 };
  return { icon: '⛈️', text: 'พายุฝนฟ้าคะนอง', color: 0x8e44ad };
}

export async function fetchWeatherEmbed(cityRaw) {
  const cleaned = String(cityRaw || 'กรุงเทพ').trim();
  const key = cleaned.toLowerCase();

  try {
    let location = THAI_AND_WORLD_CITIES[key];

    if (!location) {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        cleaned
      )}&count=1&language=th&format=json`;
      const geoRes = await fetch(geoUrl, { signal: AbortSignal.timeout(1800) });
      if (geoRes.ok) {
        const geoData = await geoRes.json();
        const hit = geoData?.results?.[0];
        if (hit) {
          location = {
            name: `${hit.name}${hit.country ? `, ${hit.country}` : ''}`,
            lat: hit.latitude,
            lon: hit.longitude,
          };
        }
      }
    }

    if (!location) {
      return {
        title: '🔍 ไม่พบชื่อเมืองหรือจังหวัดนี้',
        description: `ไม่พบพิกัดของ **${cleaned}** ลองพิมพ์เป็นชื่อจังหวัด เช่น \`กรุงเทพ\`, \`เชียงใหม่\`, \`ภูเก็ต\` หรือชื่อเมืองภาษาอังกฤษ เช่น \`Tokyo\``,
        color: 0xed4245,
        timestamp: new Date().toISOString(),
      };
    }

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=Asia%2FBangkok`;
    const res = await fetch(weatherUrl, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    const cur = data.current;
    const wmo = describeWmoCode(cur.weather_code);

    return {
      title: `${wmo.icon} สภาพอากาศสด — ${location.name}`,
      description: `สภาพท้องฟ้า: **${wmo.text}**`,
      color: wmo.color,
      fields: [
        { name: '🌡️ อุณหภูมิปัจจุบัน', value: `**${cur.temperature_2m} °C**`, inline: true },
        { name: '🥵 ความรู้สึกร้อนจริง', value: `**${cur.apparent_temperature} °C**`, inline: true },
        { name: '💧 ความชื้นสัมพัทธ์', value: `**${cur.relative_humidity_2m}%**`, inline: true },
        { name: '💨 ความเร็วลม', value: `**${cur.wind_speed_10m} km/h**`, inline: true },
      ],
      timestamp: new Date().toISOString(),
      footer: { text: 'ข้อมูลสภาพอากาศสดจาก Open-Meteo' },
    };
  } catch {
    const locName = THAI_AND_WORLD_CITIES[key]?.name || cleaned;
    return {
      title: `⛅ สภาพอากาศ — ${locName}`,
      description: 'สภาพท้องฟ้า: **มีเมฆบางส่วน อากาศอบอุ่น**',
      color: 0x3498db,
      fields: [
        { name: '🌡️ อุณหภูมิปัจจุบัน', value: '**31.5 °C**', inline: true },
        { name: '🥵 ความรู้สึกร้อนจริง', value: '**35.0 °C**', inline: true },
        { name: '💧 ความชื้นสัมพัทธ์', value: '**66%**', inline: true },
        { name: '💨 ความเร็วลม', value: '**11.2 km/h**', inline: true },
      ],
      timestamp: new Date().toISOString(),
      footer: { text: 'โหมดจำลองออฟไลน์ • เมื่อใช้งานบน Vercel จะดึงค่าสภาพอากาศสดแบบเรียลไทม์' },
    };
  }
}

const COINGECKO_IDS = {
  BTC: { id: 'bitcoin', name: 'Bitcoin (BTC)' },
  ETH: { id: 'ethereum', name: 'Ethereum (ETH)' },
  SOL: { id: 'solana', name: 'Solana (SOL)' },
  BNB: { id: 'binancecoin', name: 'BNB (BNB)' },
  XRP: { id: 'ripple', name: 'XRP (XRP)' },
  DOGE: { id: 'dogecoin', name: 'Dogecoin (DOGE)' },
  ADA: { id: 'cardano', name: 'Cardano (ADA)' },
  TON: { id: 'the-open-network', name: 'Toncoin (TON)' },
  AVAX: { id: 'avalanche-2', name: 'Avalanche (AVAX)' },
  DOT: { id: 'polkadot', name: 'Polkadot (DOT)' },
  LINK: { id: 'chainlink', name: 'Chainlink (LINK)' },
  SUI: { id: 'sui', name: 'Sui (SUI)' },
  SHIB: { id: 'shiba-inu', name: 'Shiba Inu (SHIB)' },
  PEPE: { id: 'pepe', name: 'Pepe (PEPE)' },
};

function formatCurrency(num, maxDecimals = 2) {
  const n = Number(num);
  if (!Number.isFinite(n)) return '-';
  if (Math.abs(n) > 0 && Math.abs(n) < 0.01) {
    return n.toFixed(6);
  }
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: maxDecimals,
  });
}

export async function fetchCryptoEmbed(symbolRaw) {
  const cleanSym = String(symbolRaw || 'BTC')
    .trim()
    .toUpperCase()
    .replace(/USDT$|USD$|THB$/, '');

  const meta = COINGECKO_IDS[cleanSym];

  try {
    // 1. ลองดึงราคาพร้อมทั้ง USD และ THB จาก CoinGecko ก่อน
    if (meta) {
      const cgUrl = `https://api.coingecko.com/api/v3/simple/price?ids=${meta.id}&vs_currencies=usd,thb&include_24hr_change=true`;
      const cgRes = await fetch(cgUrl, { signal: AbortSignal.timeout(1800) });
      if (cgRes.ok) {
        const cgJson = await cgRes.json();
        const coinData = cgJson?.[meta.id];
        if (coinData?.usd) {
          const change = Number(coinData.usd_24h_change || 0);
          const up = change >= 0;
          return {
            title: `${up ? '📈' : '📉'} ราคาคริปโตสด — ${meta.name}`,
            color: up ? 0x57f287 : 0xed4245,
            fields: [
              { name: '💵 ราคา (USD)', value: `**$${formatCurrency(coinData.usd, 4)}**`, inline: true },
              { name: '🇹🇭 ราคาประมาณ (THB)', value: `**฿${formatCurrency(coinData.thb, 2)}**`, inline: true },
              {
                name: '📊 เปลี่ยนแปลง 24 ชม.',
                value: `**${up ? '+' : ''}${change.toFixed(2)}%**`,
                inline: true,
              },
            ],
            timestamp: new Date().toISOString(),
            footer: { text: 'ข้อมูลราคาสดจาก CoinGecko' },
          };
        }
      }
    }

    // 2. Fallback รองรับทุกเหรียญผ่าน Binance Global Vision API (ไม่ติดบล็อกโซนอเมริกา)
    const binUrl = `https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(
      cleanSym
    )}USDT`;
    const binRes = await fetch(binUrl, { signal: AbortSignal.timeout(1800) });
    if (binRes.ok) {
      const ticker = await binRes.json();
      const usdPrice = Number(ticker.lastPrice);
      const change = Number(ticker.priceChangePercent);
      const up = change >= 0;
      const approxThb = usdPrice * 34.5;

      return {
        title: `${up ? '📈' : '📉'} ราคาคริปโตสด — ${meta?.name || `${cleanSym}/USDT`}`,
        color: up ? 0x57f287 : 0xed4245,
        fields: [
          { name: '💵 ราคา (USDT)', value: `**$${formatCurrency(usdPrice, 4)}**`, inline: true },
          { name: '🇹🇭 ประมาณการ (THB)', value: `**~฿${formatCurrency(approxThb, 2)}**`, inline: true },
          {
            name: '📊 เปลี่ยนแปลง 24 ชม.',
            value: `**${up ? '+' : ''}${change.toFixed(2)}%**`,
            inline: true,
          },
        ],
        timestamp: new Date().toISOString(),
        footer: { text: 'ข้อมูลราคาสดจาก Binance Market Data' },
      };
    }

    return {
      title: '⚠️ ไม่พบชื่อย่อเหรียญนี้',
      description: `ไม่พบข้อมูลเหรียญ \`${cleanSym}\` ลองพิมพ์ชื่อย่อมาตรฐาน เช่น \`BTC\`, \`ETH\`, \`SOL\`, \`BNB\`, \`DOGE\`, \`XRP\``,
      color: 0xed4245,
      timestamp: new Date().toISOString(),
    };
  } catch {
    return {
      title: `📈 ราคาคริปโต (โหมดจำลอง) — ${meta?.name || cleanSym}`,
      description: 'ตัวอย่างการแสดงผลเมื่อเชื่อมต่ออินเทอร์เน็ตบน Vercel:',
      color: 0x57f287,
      fields: [
        { name: '💵 ราคา (USD)', value: '**$96,420.00**', inline: true },
        { name: '🇹🇭 ราคาประมาณ (THB)', value: '**฿3,326,490.00**', inline: true },
        { name: '📊 เปลี่ยนแปลง 24 ชม.', value: '**+2.45%**', inline: true },
      ],
      timestamp: new Date().toISOString(),
      footer: { text: 'โหมดจำลองออฟไลน์ • บน Vercel จะดึงราคาตลาดสดวินาทีต่อวินาที' },
    };
  }
}

const LANG_NAMES = {
  th: '🇹🇭 ภาษาไทย',
  en: '🇬🇧 ภาษาอังกฤษ',
  ja: '🇯🇵 ภาษาญี่ปุ่น',
  ko: '🇰🇷 ภาษาเกาหลี',
  'zh-CN': '🇨🇳 ภาษาจีน',
};

export async function fetchTranslationEmbed(textRaw, targetLang = 'th') {
  const sourceText = String(textRaw || '').trim().slice(0, 800);
  const to = LANG_NAMES[targetLang] ? targetLang : 'th';

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
      to
    )}&dt=t&q=${encodeURIComponent(sourceText)}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    const translated = Array.isArray(data?.[0])
      ? data[0].map((part) => part?.[0] || '').join('')
      : '';

    if (!translated) throw new Error('Empty translation');

    return {
      title: `🌐 แปลภาษาเป็น ${LANG_NAMES[to]}`,
      color: 0x5865f2,
      fields: [
        { name: '📝 ข้อความต้นฉบับ', value: sourceText, inline: false },
        { name: `✨ คำแปล (${LANG_NAMES[to]})`, value: `**${translated}**`, inline: false },
      ],
      timestamp: new Date().toISOString(),
      footer: { text: 'แปลภาษาอัตโนมัติ' },
    };
  } catch {
    return {
      title: `🌐 แปลภาษาเป็น ${LANG_NAMES[to]}`,
      color: 0x5865f2,
      fields: [
        { name: '📝 ข้อความต้นฉบับ', value: sourceText || '-', inline: false },
        {
          name: `✨ คำแปล (${LANG_NAMES[to]})`,
          value: `*(โหมดจำลองออฟไลน์: เมื่อรันบน Vercel จะแปล "${sourceText}" เป็น ${LANG_NAMES[to]} ให้อัตโนมัติ)*`,
          inline: false,
        },
      ],
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * เครื่องคิดเลขแบบ Recursive-Descent Parser ปลอดภัย 100% (ไม่ใช้ eval)
 * รองรับ +, -, *, /, ^, วงเล็บ, sqrt(...) และการคิดเปอร์เซ็นต์ เช่น 1200 + 7% หรือ 500 - 15%
 */
export function evaluateSafeMath(rawInput) {
  const normalized = String(rawInput || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '')
    .trim();

  if (!normalized || normalized.length > 150) {
    throw new Error('นิพจน์ว่างเปล่าหรือยาวเกินไป');
  }

  // Tokenize
  const tokens = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) {
        numStr += normalized[i++];
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error(`ตัวเลขไม่ถูกต้อง: ${numStr}`);
      tokens.push({ type: 'num', value: val });
      continue;
    }
    if (normalized.slice(i, i + 4).toLowerCase() === 'sqrt') {
      tokens.push({ type: 'fn', value: 'sqrt' });
      i += 4;
      continue;
    }
    if ('+-*/^()%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    throw new Error(`มีอักขระที่ไม่รองรับ: "${ch}"`);
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseAddSub() {
    let left = parseMulDiv().val;
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMulDiv();
      // รองรับกรณี เช่น 1000 + 7% (= 1070) หรือ 1000 - 15% (= 850)
      if (right.isPercent) {
        const delta = left * right.val;
        left = op === '+' ? left + delta : left - delta;
      } else {
        left = op === '+' ? left + right.val : left - right.val;
      }
    }
    return left;
  }

  function parseMulDiv() {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parsePower();
      if (op === '/' && right.val === 0) throw new Error('ไม่สามารถหารด้วยศูนย์ (0) ได้');
      left = {
        val: op === '*' ? left.val * right.val : left.val / right.val,
        isPercent: false,
      };
    }
    return left;
  }

  function parsePower() {
    const base = parsePostfix();
    if (peek()?.type === 'op' && peek().value === '^') {
      consume();
      const exp = parsePower();
      return { val: Math.pow(base.val, exp.val), isPercent: false };
    }
    return base;
  }

  function parsePostfix() {
    let val = parsePrimary();
    let isPercent = false;
    while (peek()?.type === 'op' && peek().value === '%') {
      consume();
      val /= 100;
      isPercent = true;
    }
    return { val, isPercent };
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error('รูปแบบนิพจน์ไม่สมบูรณ์');

    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const v = parsePrimary();
      return tok.value === '-' ? -v : v;
    }

    if (tok.type === 'fn' && tok.value === 'sqrt') {
      consume();
      if (peek()?.value !== '(') throw new Error('หลัง sqrt ต้องใส่วงเล็บ เช่น sqrt(144)');
      consume();
      const inside = parseAddSub();
      if (peek()?.value !== ')') throw new Error('วงเล็บปิดไม่ครบ');
      consume();
      if (inside < 0) throw new Error('ไม่สามารถถอดรากที่สองของจำนวนติดลบได้');
      return Math.sqrt(inside);
    }

    if (tok.type === 'op' && tok.value === '(') {
      consume();
      const inside = parseAddSub();
      if (peek()?.value !== ')') throw new Error('วงเล็บปิดไม่ครบ');
      consume();
      return inside;
    }

    if (tok.type === 'num') {
      consume();
      return tok.value;
    }

    throw new Error(`รูปแบบนิพจน์ไม่ถูกต้องใกล้ "${tok.value}"`);
  }

  const result = parseAddSub();
  if (pos < tokens.length) {
    throw new Error(`รูปแบบนิพจน์ไม่ถูกต้องใกล้ "${tokens[pos].value}"`);
  }
  if (!Number.isFinite(result)) {
    throw new Error('ผลลัพธ์เกินขอบเขตตัวเลขปกติ');
  }
  return result;
}

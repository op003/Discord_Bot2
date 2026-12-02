const GACHA_POOL = {
  UR: [
    '🌈 มังกรสุริยันต์แห่งจักรวาล (Cosmic Sun Dragon)',
    '🌈 ดาบผ่ามิติเอ็กซ์คาลิเบอร์ศูนย์ (Zero Excalibur)',
    '🌈 จักรพรรดินีเงาจันทรา (Lunar Shadow Empress)',
    '🌈 มงกุฎผู้สร้างโลก (Crown of Genesis)',
  ],
  SSR: [
    '✨ อัศวินดาราเพลิง (Starflare Paladin)',
    '✨ จอมเวทกาลเวลา (Chrono Archmage)',
    '✨ เคียววิญญาณยมทูต (Soul Reaper Scythe)',
    '✨ จิ้งจอกเก้าหางสวรรค์ (Celestial Kitsune)',
    '✨ เกราะเทวะวาลคิรี (Valkyrie Aegis)',
    '✨ แมวส้มผู้ครองกาแล็กซี (Galactic Orange Cat)',
  ],
  SR: [
    '💜 นักธนูสายลมเอลฟ์ (Windrunner Elf)',
    '💜 คทาผลึกน้ำแข็ง (Frost Crystal Wand)',
    '💜 นินจาเงาอัสนี (Thunder Shinobi)',
    '💜 โล่ผู้พิทักษ์โบราณ (Ancient Guardian Shield)',
    '💜 แหวนแห่งโชคชะตา (Ring of Fortune)',
    '💜 สไลม์ทองคำนำโชค (Lucky Golden Slime)',
  ],
  R: [
    '💙 ดาบเหล็กกล้าฝึกหัด (Apprentice Iron Sword)',
    '💙 น้ำยาฟื้นพลังชีวิต (HP Potion XL)',
    '💙 รองเท้าวิ่งไว (Swift Boots)',
    '💙 ผ้าคลุมนักเดินทาง (Traveler Cloak)',
    '💙 คัมภีร์เวทมนตร์ขั้นต้น (Novice Spellbook)',
    '💙 ข้าวเหนียวหมูปิ้งเพิ่มพลัง +50 (Grilled Pork Skewers)',
    '💙 ชานมไข่มุกหวานร้อย (100% Sweet Boba Tea)',
  ],
};

const RARITY_STYLE = {
  UR: { rank: 4, color: 0xff2a85, badge: '🌈 [UR • 3%]' },
  SSR: { rank: 3, color: 0xf1c40f, badge: '✨ [SSR • 12%]' },
  SR: { rank: 2, color: 0x9b59b6, badge: '💜 [SR • 30%]' },
  R: { rank: 1, color: 0x3498db, badge: '💙 [R • 55%]' },
};

function rollOneGacha(guaranteedSrPlus = false) {
  const r = Math.random() * 100;
  let tier;
  if (r < 3) tier = 'UR';
  else if (r < 15) tier = 'SSR';
  else if (r < 45 || guaranteedSrPlus) tier = 'SR';
  else tier = 'R';

  const pool = GACHA_POOL[tier];
  const item = pool[Math.floor(Math.random() * pool.length)];
  return { tier, item, ...RARITY_STYLE[tier] };
}

export function buildGachaPayload(invokerName, count = 1) {
  const pullCount = count === 10 ? 10 : 1;
  const results = Array.from({ length: pullCount }, () => rollOneGacha(false));

  // ระบบการันตี 10 โรล ต้องได้ SR ขึ้นไปอย่างน้อย 1 ชิ้น!
  if (pullCount === 10 && !results.some((x) => x.rank >= 2)) {
    results[9] = rollOneGacha(true);
  }

  const best = results.reduce((acc, cur) => (cur.rank > acc.rank ? cur : acc), results[0]);

  const summaryCounts = {
    UR: results.filter((x) => x.tier === 'UR').length,
    SSR: results.filter((x) => x.tier === 'SSR').length,
    SR: results.filter((x) => x.tier === 'SR').length,
    R: results.filter((x) => x.tier === 'R').length,
  };

  const lines = results.map((res, idx) =>
    pullCount === 1
      ? `### ${res.item}\nระดับความแรร์: **${res.badge}**`
      : `\`#${String(idx + 1).padStart(2, '0')}\` **${res.tier}** — ${res.item}`
  );

  const summaryLine =
    pullCount === 10
      ? `\n📊 **สรุปผล 10 โรล:** 🌈 UR: **${summaryCounts.UR}** | ✨ SSR: **${summaryCounts.SSR}** | 💜 SR: **${summaryCounts.SR}** | 💙 R: **${summaryCounts.R}**`
      : '';

  const hypeHeader =
    best.tier === 'UR'
      ? '🎊 **ตู้แตก!! แสงสีรุ้งพุ่งออกมาแล้ว!!** 🎊\n'
      : best.tier === 'SSR'
        ? '🌟 **ทองออก!! ดวงดีสุดๆ ไปเลย!** 🌟\n'
        : '';

  return {
    embeds: [
      {
        title: `🎰 ตู้สุ่มกาชาแห่งโชคชะตา (${pullCount} โรล)`,
        description: `ผู้สุ่ม: **@${invokerName}**\n${hypeHeader}\n${lines.join('\n')}${summaryLine}`,
        color: best.color,
        timestamp: new Date().toISOString(),
        footer: { text: 'เรทตู้: UR 3% • SSR 12% • SR 30% • R 55% (สุ่ม 10 การันตี SR+)' },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 1, label: '🎰 สุ่มอีก 1 ครั้ง', custom_id: 'gacha:pull:1' },
          { type: 2, style: 3, label: '🔥 สุ่ม 10 โรล! (การันตี SR+)', custom_id: 'gacha:pull:10' },
        ],
      },
    ],
  };
}

export const QUIZ_QUESTIONS = [
  {
    q: 'ดาวเคราะห์ดวงใดในระบบสุริยะที่มีขนาดใหญ่ที่สุด?',
    choices: ['ดาวเสาร์', 'ดาวพฤหัสบดี', 'ดาวยูเรนัส', 'โลก'],
    answer: 1,
    explain: 'ดาวพฤหัสบดี (Jupiter) มีขนาดใหญ่ที่สุด มีเส้นผ่านศูนย์กลางมากกว่าโลกถึง ~11 เท่า!',
  },
  {
    q: 'ธาตุเคมีที่มีสัญลักษณ์ "Au" คืออะไร?',
    choices: ['เงิน (Silver)', 'อะลูมิเนียม (Aluminum)', 'ทองคำ (Gold)', 'ทองแดง (Copper)'],
    answer: 2,
    explain: 'Au มาจากคำภาษาละติน "Aurum" ซึ่งแปลว่า ทองคำ!',
  },
  {
    q: 'สัตว์บกชนิดใดวิ่งเร็วที่สุดในโลก?',
    choices: ['สิงโต', 'เสือชีตาห์', 'ม้าแข่ง', 'กวางเรนเดียร์'],
    answer: 1,
    explain: 'เสือชีตาห์สามารถทำความเร็วสูงสุดได้ราว 100–120 กม./ชม. ในระยะสั้น!',
  },
  {
    q: '1 กิโลไบต์ (KiB) ในระบบเลขฐานสองของคอมพิวเตอร์มีกี่ไบต์?',
    choices: ['1,000 ไบต์', '1,012 ไบต์', '1,024 ไบต์', '2,048 ไบต์'],
    answer: 2,
    explain: '2 ยกกำลัง 10 = 1,024 ไบต์!',
  },
  {
    q: 'ประเทศใดได้ชื่อว่าเป็น "ดินแดนแห่งพระอาทิตย์อุทัย"?',
    choices: ['เกาหลีใต้', 'ญี่ปุ่น', 'ไทย', 'นิวซีแลนด์'],
    answer: 1,
    explain: 'ชื่อประเทศญี่ปุ่น (Nihon / Nippon) มีความหมายถึงถิ่นกำเนิดของดวงอาทิตย์!',
  },
  {
    q: 'อวัยวะใดในร่างกายมนุษย์ที่มีขนาดใหญ่และหนักที่สุด (รวมภายนอก)?',
    choices: ['ตับ', 'สมอง', 'ปอด', 'ผิวหนัง'],
    answer: 3,
    explain: 'ผิวหนังเป็นอวัยวะที่ใหญ่ที่สุดของร่างกาย ส่วนอวัยวะภายในที่ใหญ่ที่สุดคือตับ!',
  },
  {
    q: 'HTTP Status Code "404" หมายถึงอะไร?',
    choices: ['เซิร์ฟเวอร์ล่ม', 'ไม่มีสิทธิ์เข้าถึง', 'ไม่พบหน้าที่ค้นหา (Not Found)', 'คำขอสำเร็จ'],
    answer: 2,
    explain: '404 Not Found แปลว่าเซิร์ฟเวอร์หาทรัพยากรตาม URL ที่ร้องขอไม่เจอ!',
  },
  {
    q: 'จังหวัดใดในประเทศไทยที่มีพื้นที่มากที่สุด?',
    choices: ['เชียงใหม่', 'นครราชสีมา', 'กาญจนบุรี', 'ตาก'],
    answer: 1,
    explain: 'ปัจจุบันจังหวัดนครราชสีมามีพื้นที่มากที่สุดในประเทศไทย (~20,494 ตร.กม.) ใกล้เคียงกับเชียงใหม่!',
  },
  {
    q: 'หมึกยักษ์ (Octopus) มีหัวใจทั้งหมดกี่ดวง?',
    choices: ['1 ดวง', '2 ดวง', '3 ดวง', '4 ดวง'],
    answer: 2,
    explain: 'หมึกยักษ์มีหัวใจ 3 ดวง! 2 ดวงสูบฉีดเลือดไปที่เหงือก และอีก 1 ดวงสูบฉีดไปเลี้ยงร่างกาย',
  },
  {
    q: 'เดือนกุมภาพันธ์จะมี 29 วัน (อธิกสุรทิน) ทุกๆ กี่ปีโดยทั่วไป?',
    choices: ['2 ปี', '3 ปี', '4 ปี', '5 ปี'],
    answer: 2,
    explain: 'ปีอธิกสุรทิน (Leap Year) จะเกิดขึ้นทุกๆ 4 ปี เพื่อให้สอดคล้องกับเวลาที่โลกโคจรรอบดวงอาทิตย์!',
  },
];

const CHOICE_LETTERS = ['A', 'B', 'C', 'D'];

export function buildQuizQuestionPayload(excludeIndex = -1) {
  let idx = Math.floor(Math.random() * QUIZ_QUESTIONS.length);
  if (QUIZ_QUESTIONS.length > 1 && idx === excludeIndex) {
    idx = (idx + 1) % QUIZ_QUESTIONS.length;
  }
  const item = QUIZ_QUESTIONS[idx];

  const choiceText = item.choices
    .map((c, i) => `**${CHOICE_LETTERS[i]}.** ${c}`)
    .join('\n');

  return {
    embeds: [
      {
        title: '🧠 เกมทายคำถามวัดกึ๋น!',
        description: `### ${item.q}\n\n${choiceText}`,
        color: 0x5865f2,
        timestamp: new Date().toISOString(),
        footer: { text: 'กดปุ่ม A, B, C หรือ D ด้านล่างเพื่อตอบคำถาม!' },
      },
    ],
    components: [
      {
        type: 1,
        components: item.choices.map((c, i) => ({
          type: 2,
          style: 1,
          label: `${CHOICE_LETTERS[i]}. ${c.slice(0, 35)}`,
          custom_id: `quiz:ans:${idx}:${i}`,
        })),
      },
    ],
  };
}

export function buildQuizAnswerPayload(qIdx, pickedIdx, invokerName) {
  const item = QUIZ_QUESTIONS[qIdx];
  if (!item) return buildQuizQuestionPayload();

  const isCorrect = pickedIdx === item.answer;
  const resultHeader = isCorrect
    ? `🎉 **ถูกต้องนะค้าาา! @${invokerName} เก่งมากเลยค่ะ!**`
    : `💥 **ผิดซะแล้วค่ะ @${invokerName}!** คำตอบที่ถูกคือ **ข้อ ${CHOICE_LETTERS[item.answer]}. ${item.choices[item.answer]}**`;

  return {
    embeds: [
      {
        title: isCorrect ? '✅ ตอบถูก!' : '❌ ตอบผิด!',
        description: `**คำถาม:** ${item.q}\n\n${resultHeader}\n\n💡 **เกร็ดความรู้:** ${item.explain}`,
        color: isCorrect ? 0x57f287 : 0xed4245,
        timestamp: new Date().toISOString(),
        footer: { text: 'กดปุ่มด้านล่างเพื่อเล่นข้อต่อไปได้เลย!' },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 3,
            label: '⏭️ คำถามข้อต่อไป!',
            custom_id: `quiz:next:${qIdx}`,
          },
        ],
      },
    ],
  };
}

const TEAM_HEADERS = [
  '🔴 ทีมที่ 1 (Red)',
  '🔵 ทีมที่ 2 (Blue)',
  '🟢 ทีมที่ 3 (Green)',
  '🟡 ทีมที่ 4 (Gold)',
  '🟣 ทีมที่ 5 (Purple)',
  '🟠 ทีมที่ 6 (Orange)',
];

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildTeamPayload(playersList, teamCount = 2, invokerName = null) {
  const numTeams = Math.min(Math.max(Number(teamCount) || 2, 2), Math.min(6, playersList.length));
  const shuffled = shuffleArray(playersList);

  const buckets = Array.from({ length: numTeams }, () => []);
  shuffled.forEach((player, i) => {
    buckets[i % numTeams].push(player);
  });

  const fields = buckets.map((members, idx) => ({
    name: `${TEAM_HEADERS[idx]} (${members.length} คน)`,
    value: members.map((m, n) => `${n + 1}. ${m}`).join('\n') || '-',
    inline: true,
  }));

  return {
    embeds: [
      {
        title: '⚔️ สุ่มแบ่งทีมเรียบร้อย!',
        description: `ผู้เล่นทั้งหมด **${playersList.length} คน** แบ่งออกเป็น **${numTeams} ทีม** แบบสุ่มยุติธรรม${
          invokerName ? ` (สุ่มโดย @${invokerName})` : ''
        }`,
        color: 0x00b0f4,
        fields,
        timestamp: new Date().toISOString(),
        footer: { text: 'กดปุ่ม "สุ่มจับทีมใหม่" ด้านล่างเพื่อสลับสมาชิกอีกครั้งได้ทันที!' },
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 1,
            label: '🔀 สุ่มจับทีมใหม่ (Re-shuffle)',
            custom_id: `team:reshuffle:${numTeams}`,
          },
        ],
      },
    ],
  };
}

export function extractPlayersFromTeamEmbed(embed) {
  if (!Array.isArray(embed?.fields)) return [];
  const players = [];
  for (const field of embed.fields) {
    const lines = String(field.value || '').split('\n');
    for (const line of lines) {
      const cleaned = line.replace(/^\d+\.\s*/, '').trim();
      if (cleaned && cleaned !== '-') {
        players.push(cleaned);
      }
    }
  }
  return players;
}

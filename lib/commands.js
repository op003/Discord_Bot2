/**
 * รายการคำสั่ง Slash Commands ทั้งหมดของบอท (35 คำสั่ง • AI Chat Lounge & Server Decorator Edition)
 * ใช้ร่วมกันระหว่าง scripts/register-commands.js, api/register.js, lib/bot.js และหน้าเว็บ Dashboard
 */
export const COMMANDS = [
  // ================= ✨ หมวดสร้างห้องคุยกับบอท & ตกแต่งเซิร์ฟเวอร์อัตโนมัติ =================
  {
    name: 'setup_aichat',
    description: 'สร้างช่องแชทสำหรับคุยกับบอท AI โดยเฉพาะ พร้อมแผงปุ่มกดคุยสดทันที! 🤖💬',
    options: [
      {
        name: 'mode',
        description: 'เลือกสร้างช่องแชทใหม่ให้เลย หรือวางแผงคุยกับบอทในห้องปัจจุบัน',
        type: 3, // STRING
        required: false,
        choices: [
          { name: '🆕 สร้างห้องแชทใหม่ให้อัตโนมัติ (#╭・🤖・คุยกับ-ai)', value: 'create_new' },
          { name: '📍 วางแผงปุ่มคุยกับ AI ลงในห้องปัจจุบันนี้เลย', value: 'current_channel' },
        ],
      },
      {
        name: 'channel_name',
        description: 'ตั้งชื่อห้องเอง (เว้นว่าง = ใช้ชื่อสวยๆ ╭・🤖・คุยกับ-ai)',
        type: 3,
        required: false,
      },
      {
        name: 'persona',
        description: 'บุคลิก AI หลักประจำห้องนี้',
        type: 3,
        required: false,
        choices: [
          { name: '✨ Astr (ผู้ช่วยสาวอัจฉริยะรอบด้าน)', value: 'astr' },
          { name: '🎀 คิราระเมดจัง (สาวเมดประจำตัวสุดน่ารัก)', value: 'maid' },
          { name: '🐾 เนโกะจัง (~เมี๊ยว สดใสน่ารัก)', value: 'neko' },
          { name: '🔥 เพื่อนสาวปากแซ่บ (สายฮาประจำแก๊ง)', value: 'roast' },
          { name: '💻 Senior Dev (สายโค้ด)', value: 'coder' },
          { name: '🎓 อาจารย์เซนเซย์ (สายติวความรู้)', value: 'sensei' },
        ],
      },
    ],
  },
  {
    name: 'setup_server',
    description: 'เนรมิตตกแต่งเซิร์ฟเวอร์อัตโนมัติ! สร้างหมวดหมู่ ห้องแชทสวยๆ ห้องเสียง & ห้อง AI 🏰✨',
    options: [
      {
        name: 'theme',
        description: 'เลือกสไตล์ธีมที่ต้องการให้บอทจัดแต่งเซิร์ฟเวอร์ให้',
        type: 3,
        required: true,
        choices: [
          { name: '🎮 Gaming & Community (โซนต้อนรับ + แชท + กาชา + ตี้เกม)', value: 'gaming' },
          { name: '🌸 Aesthetic Pastel Cafe (คาเฟ่น่ารักพาสเทล + ห้องเนโกะ AI)', value: 'cafe' },
          { name: '🤖 AI & Creator Studio (สตูดิโอ AI + อวดภาพ + โค้ดดิ้ง)', value: 'aistudio' },
          { name: '📚 Study & Chill Lounge (โซนอ่านหนังสือ + ถามเซนเซย์ AI)', value: 'study' },
        ],
      },
    ],
  },
  {
    name: 'decorate_channel',
    description: 'ตกแต่งชื่อห้องแชทให้มีกรอบสัญลักษณ์และอีโมจิสวยๆ ในคลิกเดียว 🎀',
    options: [
      {
        name: 'new_name',
        description: 'ชื่อห้องใหม่ เช่น พูดคุยทั่วไป หรือ หาตี้เล่นเกม',
        type: 3,
        required: true,
      },
      {
        name: 'emoji',
        description: 'อีโมจินำหน้าชื่อห้อง (เช่น ✨, 🌸, 🎮, ☕)',
        type: 3,
        required: false,
      },
      {
        name: 'frame',
        description: 'เลือกรูปแบบกรอบสัญลักษณ์หน้าชื่อห้อง',
        type: 3,
        required: false,
        choices: [
          { name: '✨・ชื่อห้อง (จุดคั่นมินิมอล)', value: 'dot' },
          { name: '╭・✨・ชื่อห้อง (เส้นเปิดหัวหมวด)', value: 'top' },
          { name: '┃・✨・ชื่อห้อง (เส้นกลางหมวด)', value: 'mid' },
          { name: '╰・✨・ชื่อห้อง (เส้นปิดท้ายหมวด)', value: 'bot' },
          { name: '〘✨〙ชื่อห้อง (กรอบญี่ปุ่นสุดเท่)', value: 'jp' },
          { name: '✦・✨・ชื่อห้อง (ประกายดาว)', value: 'star' },
        ],
      },
      {
        name: 'topic',
        description: 'ข้อความคำอธิบายหัวข้อห้องด้านบน (ไม่บังคับ)',
        type: 3,
        required: false,
      },
      {
        name: 'channel',
        description: 'เลือกห้องที่ต้องการแต่ง (เว้นว่าง = แต่งห้องที่พิมพ์อยู่นี้เลย)',
        type: 7, // CHANNEL
        required: false,
      },
    ],
  },
  {
    name: 'create_roles',
    description: 'เสกเซ็ตยศสีสวยๆ (พาสเทล/นีออน/เกมเมอร์) เข้าเซิร์ฟเวอร์ + แผงกดรับยศ! 🎨',
    options: [
      {
        name: 'palette',
        description: 'เลือกโทนสียศทั้ง 4 ยศที่ต้องการให้บอทสร้างให้',
        type: 3,
        required: true,
        choices: [
          { name: '🌸 Pastel Aesthetic (ชมพูซากุระ / ฟ้าปุยเมฆ / มัทฉะ / ครีม)', value: 'pastel' },
          { name: '⚡ Cyberpunk Neon (ม่วงไซเบอร์ / ฟ้านีออน / ชมพูเลเซอร์ / เขียวมะนาว)', value: 'neon' },
          { name: '🎮 Gamer Class (MVP Carry / Duelist / Tank / Healer)', value: 'gaming' },
          { name: '👑 Royal Luxury (ทองคำ / เพชร / แดงกำมะหยี่ / ม่วงรัตติกาล)', value: 'royal' },
        ],
      },
    ],
  },
  {
    name: 'decor_banner',
    description: 'ส่งป้ายแบนเนอร์และกรอบเส้นคั่นสวยๆ สำหรับตกแต่งหัวห้องแชท 🌸',
    options: [
      {
        name: 'style',
        description: 'เลือกดีไซน์ป้ายตกแต่ง',
        type: 3,
        required: true,
        choices: [
          { name: '🌸 Welcome Pink (ป้ายต้อนรับโทนชมพูพาสเทล)', value: 'welcome_pink' },
          { name: '🌌 Starlight Galaxy (ป้ายโทนอวกาศดวงดาวสุดเท่)', value: 'galaxy' },
          { name: '✨ Sparkle Divider (เส้นคั่นระเบียบห้องวิบวับ)', value: 'divider' },
          { name: '☕ Cozy Cafe (ป้ายสไตล์คาเฟ่อบอุ่น)', value: 'cafe' },
        ],
      },
      {
        name: 'title',
        description: 'หัวข้อบนป้าย (เว้นว่าง = ใช้ข้อความต้อนรับสวยๆ อัตโนมัติ)',
        type: 3,
        required: false,
      },
      {
        name: 'subtitle',
        description: 'ข้อความคำบรรยายใต้ป้าย (ไม่บังคับ)',
        type: 3,
        required: false,
      },
    ],
  },

  // ================= 🎵 หมวดบอทเพลง & ห้องส่งลิงก์เพลง (Spotify & YouTube) =================
  {
    name: 'setup_music',
    description: 'สร้างห้องขอเพลง (#╭・🎵・ขอเพลง) + ห้องเสียงฟังเพลง พร้อมเครื่องเล่นอัตโนมัติ 🎧',
  },
  {
    name: 'play',
    description: 'เปิดเพลงหรือเพิ่มคิวจากลิงก์ Spotify, YouTube หรือชื่อเพลง 🎵',
    options: [
      {
        name: 'query',
        description: 'วางลิงก์เพลงจาก Spotify / YouTube หรือพิมพ์ชื่อเพลงที่ต้องการฟัง',
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: 'music_panel',
    description: 'แสดงแผงเครื่องเล่นเพลงและปุ่มวางลิงก์ขอเพลงในห้องปัจจุบัน 🎶',
  },

  // ================= 🧠 หมวด AI Agent & ผู้ช่วยอัจฉริยะ (AstrBot Mode) =================
  {
    name: 'ai',
    description: 'คุยกับ AI Agent อัจฉริยะ (ค้นข้อมูลสด + จำบทสนทนา + เลือกบุคลิกได้) 🧠',
    options: [
      {
        name: 'prompt',
        description: 'คำถามหรือเรื่องที่อยากคุยกับ AI (ถามอากาศ/คริปโต/คำนวณเลข/ความรู้ทั่วไปได้เลย)',
        type: 3, // STRING
        required: true,
      },
      {
        name: 'persona',
        description: 'เลือกบุคลิกของ AI สำหรับคำตอบนี้ (ไม่เลือก = ใช้บุคลิกประจำตัวของคุณ)',
        type: 3,
        required: false,
        choices: [
          { name: '✨ Astr (ผู้ช่วยสาวอัจฉริยะรอบด้าน)', value: 'astr' },
          { name: '🎀 คิราระเมดจัง (สาวเมดประจำตัวสุดน่ารัก)', value: 'maid' },
          { name: '🐾 เนโกะจัง (สาวน้อยหูแมวขี้อ้อน ~เมี๊ยว)', value: 'neko' },
          { name: '💻 Senior Dev (สายเขียนโค้ด & แก้บั๊ก)', value: 'coder' },
          { name: '🎓 อาจารย์เซนเซย์ (ติวเตอร์อธิบายเข้าใจง่าย)', value: 'sensei' },
          { name: '🔥 เพื่อนสาวปากแซ่บ (กวนๆ ฮาๆ)', value: 'roast' },
          { name: '🎨 ตัวละครที่คุณปั้นนิสัยไว้เอง (Custom)', value: 'custom' },
        ],
      },
    ],
  },
  {
    name: 'persona',
    description: 'ดูหรือเปลี่ยนบุคลิกสาว AI ประจำตัวของคุณ (AstrBot × Kirara Studio) 🎭',
    options: [
      {
        name: 'style',
        description: 'เลือกบุคลิกเริ่มต้นเวลาคุณคุยกับ AI',
        type: 3,
        required: false,
        choices: [
          { name: '✨ Astr (ผู้ช่วยสาวอัจฉริยะรอบด้าน)', value: 'astr' },
          { name: '🎀 คิราระเมดจัง (สาวเมดประจำตัวสุดน่ารัก)', value: 'maid' },
          { name: '🐾 เนโกะจัง (สาวน้อยหูแมวขี้อ้อน ~เมี๊ยว)', value: 'neko' },
          { name: '💻 Senior Dev (สายเขียนโค้ด & แก้บั๊ก)', value: 'coder' },
          { name: '🎓 อาจารย์เซนเซย์ (ติวเตอร์อธิบายเข้าใจง่าย)', value: 'sensei' },
          { name: '🔥 เพื่อนสาวปากแซ่บ (กวนๆ ฮาๆ)', value: 'roast' },
          { name: '🎨 ตัวละครที่คุณปั้นนิสัยไว้เอง (Custom)', value: 'custom' },
        ],
      },
    ],
  },
  {
    name: 'custom_persona',
    description: 'ปั้นชื่อและนิสัยตัวละครสาว AI ของคุณเองได้ตามใจ (Kirara Persona DIY) 🎨🌸',
    options: [
      {
        name: 'name',
        description: 'ตั้งชื่อตัวละคร (เว้นว่างเพื่อเปิดหน้าต่าง Popup กรอกสะดวกๆ ได้เลยค่ะ)',
        type: 3,
        required: false,
      },
      {
        name: 'traits',
        description: 'นิสัย บทบาท และสไตล์การพูดของน้อง (เช่น เมดซึนเดเระ ขี้อ้อน ชอบทำขนม)',
        type: 3,
        required: false,
      },
      {
        name: 'call_user',
        description: 'คำที่อยากให้น้องเรียกคุณ (เช่น นายท่าน, พี่จ๋า, คุณหนู หรือชื่อเล่น)',
        type: 3,
        required: false,
      },
    ],
  },
  {
    name: 'affection',
    description: 'ดูสมุดค่าความสนิทสนมกับน้อง AI พร้อมปุ่มลูบหัวและป้อนขนมเค้ก 💕🍰',
  },
  {
    name: 'rpg',
    description: 'ผจญภัยเนื้อเรื่องโต้ตอบกับ AI แบบเลือกช้อยส์ได้สดๆ (Kirara Immersive RPG) 🗡️✨',
    options: [
      {
        name: 'world',
        description: 'เลือกโลกแฟนตาซีที่ต้องการเข้าไปผจญภัย',
        type: 3,
        required: false,
        choices: [
          { name: '🗡️ ต่างโลกแฟนตาซี & กิลด์นักผจญภัย (Isekai)', value: 'isekai' },
          { name: '🌸 โรงเรียนเวทมนตร์ & ชมรมปริศนา (Magic Academy)', value: 'academy' },
          { name: '🌆 มหานครนีออนไซเบอร์พังก์ 2099 (Cyberpunk)', value: 'cyberpunk' },
          { name: '☕ คาเฟ่ลับยามเที่ยงคืนกับเมดสาว (Midnight Maid Cafe)', value: 'cafe' },
        ],
      },
    ],
  },
  {
    name: 'summarize',
    description: 'ให้ AI ช่วยสรุปบทความยาวๆ หรือแชทประชุมให้สั้นกระชับเข้าใจง่าย 📝',
    options: [
      {
        name: 'text',
        description: 'ข้อความหรือเนื้อหาที่ต้องการให้ AI สรุป',
        type: 3,
        required: true,
      },
      {
        name: 'format',
        description: 'รูปแบบการสรุปที่ต้องการ',
        type: 3,
        required: false,
        choices: [
          { name: '📌 สรุปเป็นหัวข้อย่อย (Bullet Points)', value: 'bullets' },
          { name: '⚡ สรุปสั้นจบใน 3 บรรทัด (TL;DR)', value: 'tldr' },
          { name: '📋 สกัดงานที่ต้องทำต่อ (Action Items)', value: 'actions' },
        ],
      },
    ],
  },
  {
    name: 'code',
    description: 'ให้ AI Senior Dev ช่วยเขียนโค้ด แก้บั๊ก หรืออธิบายโค้ด 💻',
    options: [
      {
        name: 'task',
        description: 'โจทย์โค้ด บั๊กที่เจอ หรือโค้ดที่อยากให้อธิบาย',
        type: 3,
        required: true,
      },
      {
        name: 'language',
        description: 'ภาษาโปรแกรมที่ต้องการ',
        type: 3,
        required: false,
        choices: [
          { name: 'JavaScript / Node.js', value: 'JavaScript' },
          { name: 'Python', value: 'Python' },
          { name: 'TypeScript', value: 'TypeScript' },
          { name: 'HTML / CSS', value: 'HTML/CSS' },
          { name: 'SQL', value: 'SQL' },
          { name: 'C / C++ / C#', value: 'C/C++/C#' },
          { name: 'Go / Rust', value: 'Go/Rust' },
        ],
      },
    ],
  },
  {
    name: 'imagine',
    description: 'เสกภาพศิลปะด้วย AI พร้อมปุ่มสุ่มวาดมุมใหม่ 🎨',
    options: [
      {
        name: 'prompt',
        description: 'คำบรรยายภาพที่อยากให้วาด (เช่น black cat wizard under starry sky)',
        type: 3,
        required: true,
      },
      {
        name: 'style',
        description: 'สไตล์ภาพศิลปะ',
        type: 3,
        required: false,
        choices: [
          { name: '🎨 Anime / มังงะญี่ปุ่น', value: 'anime' },
          { name: '📸 ภาพถ่ายสมจริง (Photorealistic)', value: 'photo' },
          { name: '🌆 Cyberpunk นีออนไซไฟ', value: 'cyberpunk' },
          { name: '🪄 แฟนตาซีอลังการ (Fantasy Art)', value: 'fantasy' },
          { name: '🧸 3D Cute สุดน่ารัก', value: 'cute3d' },
        ],
      },
    ],
  },
  {
    name: 'aistatus',
    description: 'เช็คสถานะสมองกล AI Agent, โมเดลที่เชื่อมต่อ และทักษะที่เปิดใช้งาน 🔌',
  },

  // ================= 🛠️ หมวดทั่วไป & ข้อมูลเซิร์ฟเวอร์ =================
  {
    name: 'ping',
    description: 'เช็คสถานะและการตอบสนองของบอท',
  },
  {
    name: 'hello',
    description: 'ทักทายบอทอย่างเป็นกันเอง',
  },
  {
    name: 'help',
    description: 'ดูคู่มือคำสั่งทั้งหมดของบอทแยกตามหมวดหมู่ 📚',
  },
  {
    name: 'serverinfo',
    description: 'ดูข้อมูลเซิร์ฟเวอร์และช่องแชทปัจจุบัน 🏰',
  },
  {
    name: 'userinfo',
    description: 'ดูข้อมูลโปรไฟล์ผู้ใช้ วันสร้างบัญชี และบทบาท 👤',
    options: [
      {
        name: 'user',
        description: 'ผู้ใช้ที่ต้องการดูข้อมูล (เว้นว่าง = ดูข้อมูลตัวเอง)',
        type: 6, // USER
        required: false,
      },
    ],
  },
  {
    name: 'rules',
    description: 'แสดงการ์ดกฎระเบียบประจำเซิร์ฟเวอร์พร้อมปุ่มกดรับทราบ 📜',
    options: [
      {
        name: 'custom_rules',
        description: 'ข้อความกฎเพิ่มเติม (คั่นแต่ละข้อด้วยเครื่องหมาย | ไม่บังคับ)',
        type: 3, // STRING
        required: false,
      },
    ],
  },

  // ================= 🛡️ หมวดดูแลเซิร์ฟเวอร์ & ฟอร์มโต้ตอบ =================
  {
    name: 'say',
    description: 'ให้บอทพูดข้อความแทนคุณ 💬',
    options: [
      {
        name: 'message',
        description: 'ข้อความที่ต้องการให้บอทพูด',
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: 'announce',
    description: 'สร้างการ์ดประกาศทางการสุดเท่ประจำเซิร์ฟเวอร์ 📢',
    options: [
      {
        name: 'title',
        description: 'หัวข้อประกาศ',
        type: 3,
        required: true,
      },
      {
        name: 'message',
        description: 'เนื้อหาประกาศ (ใช้ | เพื่อขึ้นบรรทัดใหม่ได้)',
        type: 3,
        required: true,
      },
      {
        name: 'theme',
        description: 'โทนสีของการ์ดประกาศ',
        type: 3,
        required: false,
        choices: [
          { name: '💙 น้ำเงิน Discord (มาตรฐาน)', value: 'blurple' },
          { name: '💚 เขียว (ข่าวดี / อัปเดต)', value: 'green' },
          { name: '💛 ทอง (กิจกรรมพิเศษ)', value: 'gold' },
          { name: '❤️ แดง (แจ้งเตือนสำคัญ / ด่วน)', value: 'red' },
          { name: '💜 ม่วง (ประกาศทั่วไป)', value: 'purple' },
        ],
      },
    ],
  },
  {
    name: 'poll',
    description: 'สร้างโพลโหวตแบบปุ่มกดนับคะแนนและเปอร์เซ็นต์สด 📊',
    options: [
      { name: 'question', description: 'หัวข้อคำถามโพล', type: 3, required: true },
      { name: 'option1', description: 'ตัวเลือกที่ 1', type: 3, required: true },
      { name: 'option2', description: 'ตัวเลือกที่ 2', type: 3, required: true },
      { name: 'option3', description: 'ตัวเลือกที่ 3 (ไม่บังคับ)', type: 3, required: false },
      { name: 'option4', description: 'ตัวเลือกที่ 4 (ไม่บังคับ)', type: 3, required: false },
    ],
  },
  {
    name: 'rolepanel',
    description: 'สร้างแผงปุ่มกดรับยศ-ถอดยศด้วยตัวเอง (Self-Role Buttons) 🎭',
    options: [
      {
        name: 'role1',
        description: 'ยศที่ 1 ที่เปิดให้สมาชิกกดรับ/ถอดได้',
        type: 8, // ROLE
        required: true,
      },
      {
        name: 'role2',
        description: 'ยศที่ 2 (ไม่บังคับ)',
        type: 8,
        required: false,
      },
      {
        name: 'role3',
        description: 'ยศที่ 3 (ไม่บังคับ)',
        type: 8,
        required: false,
      },
      {
        name: 'role4',
        description: 'ยศที่ 4 (ไม่บังคับ)',
        type: 8,
        required: false,
      },
      {
        name: 'title',
        description: 'หัวข้อแผงรับยศ (ค่าเริ่มต้น: เลือกรับยศประจำตัว)',
        type: 3,
        required: false,
      },
    ],
  },
  {
    name: 'ticketpanel',
    description: 'วางปุ่มเปิดตั๋วติดต่อแอดมินพร้อมฟอร์มกรอกรายละเอียด 🎫',
    options: [
      {
        name: 'title',
        description: 'หัวข้อกล่องเปิดตั๋ว (ไม่บังคับ)',
        type: 3,
        required: false,
      },
      {
        name: 'description',
        description: 'คำอธิบายสำหรับผู้ต้องการติดต่อทีมงาน (ไม่บังคับ)',
        type: 3,
        required: false,
      },
    ],
  },
  {
    name: 'feedback',
    description: 'เปิดหน้าต่างฟอร์มส่งข้อเสนอแนะหรือรายงานปัญหา 📝',
  },

  // ================= 🎮 หมวดมินิเกม & กิจกรรมสนุกๆ =================
  {
    name: 'gacha',
    description: 'สุ่มตู้กาชาลุ้นรับไอเทมและฮีโร่ระดับ UR / SSR! 🎰',
    options: [
      {
        name: 'pulls',
        description: 'จำนวนครั้งที่สุ่ม (10 โรล การันตีระดับ SR ขึ้นไป!)',
        type: 4, // INTEGER
        required: false,
        choices: [
          { name: '🎰 สุ่ม 1 ครั้ง (Single Pull)', value: 1 },
          { name: '🔥 สุ่ม 10 โรลรวด! (การันตี SR+)', value: 10 },
        ],
      },
    ],
  },
  {
    name: 'quiz',
    description: 'เล่นเกมทายคำถามความรู้รอบตัวและคำถามกวนๆ 4 ตัวเลือก 🧠',
  },
  {
    name: 'team',
    description: 'สุ่มแบ่งทีมเล่นเกมกับเพื่อนอย่างยุติธรรมพร้อมปุ่มสุ่มใหม่ ⚔️',
    options: [
      {
        name: 'players',
        description: 'รายชื่อผู้เล่นคั่นด้วยลูกน้ำ เช่น เอก, บอย, แนน, มิ้น',
        type: 3,
        required: true,
      },
      {
        name: 'teams',
        description: 'จำนวนทีมที่ต้องการแบ่ง (2-6 ทีม, ค่าเริ่มต้น: 2)',
        type: 4,
        required: false,
        min_value: 2,
        max_value: 6,
      },
    ],
  },
  {
    name: 'rps',
    description: 'เล่นเป่ายิ้งฉุบกับบอทผ่านปุ่มกด ✊✋✌️',
  },
  {
    name: '8ball',
    description: 'ถามลูกแก้ววิเศษทำนายดวง 🔮',
    options: [
      {
        name: 'question',
        description: 'คำถามที่คุณอยากถามลูกแก้ววิเศษ',
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: 'roll',
    description: 'ทอยลูกเต๋าสุ่มตัวเลข 🎲',
    options: [
      {
        name: 'sides',
        description: 'จำนวนหน้าของลูกเต๋า (ค่าเริ่มต้น: 6)',
        type: 4,
        required: false,
        min_value: 2,
        max_value: 100000,
      },
      {
        name: 'count',
        description: 'จำนวนลูกเต๋าที่ทอย (1-20 ลูก, ค่าเริ่มต้น: 1)',
        type: 4,
        required: false,
        min_value: 1,
        max_value: 20,
      },
    ],
  },
  {
    name: 'coinflip',
    description: 'โยนเหรียญเสี่ยงทาย หัว หรือ ก้อย 🪙',
  },
  {
    name: 'choose',
    description: 'ให้บอทช่วยสุ่มเลือกจากตัวเลือกที่กำหนด 🎯',
    options: [
      {
        name: 'choices',
        description: 'ใส่ตัวเลือกคั่นด้วยลูกน้ำ เช่น กะเพรา, ชาบู, ส้มตำ',
        type: 3,
        required: true,
      },
    ],
  },

  // ================= 🌐 หมวดเครื่องมือ & ข้อมูลเรียลไทม์ =================
  {
    name: 'weather',
    description: 'เช็คสภาพอากาศและอุณหภูมิสดของจังหวัดในไทยและเมืองทั่วโลก 🌤️',
    options: [
      {
        name: 'city',
        description: 'ชื่อจังหวัดหรือเมือง เช่น กรุงเทพ, เชียงใหม่, ภูเก็ต, Tokyo',
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: 'crypto',
    description: 'เช็คราคาเหรียญคริปโตแบบเรียลไทม์ (USD และ THB) 💰',
    options: [
      {
        name: 'symbol',
        description: 'ชื่อย่อเหรียญ เช่น BTC, ETH, SOL, BNB, DOGE, XRP',
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: 'translate',
    description: 'แปลภาษาข้อความด่วนในแชท 🌐',
    options: [
      {
        name: 'text',
        description: 'ข้อความที่ต้องการแปล',
        type: 3,
        required: true,
      },
      {
        name: 'to',
        description: 'ภาษาปลายทาง (ค่าเริ่มต้น: ภาษาไทย)',
        type: 3,
        required: false,
        choices: [
          { name: '🇹🇭 ภาษาไทย (Thai)', value: 'th' },
          { name: '🇬🇧 ภาษาอังกฤษ (English)', value: 'en' },
          { name: '🇯🇵 ภาษาญี่ปุ่น (Japanese)', value: 'ja' },
          { name: '🇰🇷 ภาษาเกาหลี (Korean)', value: 'ko' },
          { name: '🇨🇳 ภาษาจีน (Chinese)', value: 'zh-CN' },
        ],
      },
    ],
  },
  {
    name: 'calc',
    description: 'เครื่องคิดเลขด่วนและช่วยหารค่าอาหารกับเพื่อน 🧮',
    options: [
      {
        name: 'expression',
        description: 'โจทย์เลข เช่น (1450 + 10%) / 4 หรือ 2^10',
        type: 3,
        required: true,
      },
    ],
  },
];

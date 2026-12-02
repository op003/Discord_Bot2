/**
 * รายการคำสั่ง Slash Commands ทั้งหมดของบอท
 * ใช้ร่วมกันระหว่าง scripts/register-commands.js, lib/bot.js และหน้าเว็บจำลอง
 */
export const COMMANDS = [
  {
    name: 'ping',
    description: 'เช็คสถานะและการตอบสนองของบอท',
  },
  {
    name: 'hello',
    description: 'ทักทายบอทอย่างเป็นกันเอง',
  },
  {
    name: '8ball',
    description: 'ถามลูกแก้ววิเศษทำนายดวง 🔮',
    options: [
      {
        name: 'question',
        description: 'คำถามที่คุณอยากถามลูกแก้ววิเศษ',
        type: 3, // STRING
        required: true,
      },
    ],
  },
  {
    name: 'serverinfo',
    description: 'ดูข้อมูลเซิร์ฟเวอร์และช่องแชทปัจจุบัน',
  },
  {
    name: 'userinfo',
    description: 'ดูข้อมูลโปรไฟล์ผู้ใช้',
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
    name: 'say',
    description: 'ให้บอทพูดข้อความแทนคุณ',
    options: [
      {
        name: 'message',
        description: 'ข้อความที่ต้องการให้บอทพูด',
        type: 3, // STRING
        required: true,
      },
    ],
  },
  {
    name: 'poll',
    description: 'สร้างโพลโหวตแบบปุ่มกดนับคะแนนสด 📊',
    options: [
      { name: 'question', description: 'หัวข้อคำถามโพล', type: 3, required: true },
      { name: 'option1', description: 'ตัวเลือกที่ 1', type: 3, required: true },
      { name: 'option2', description: 'ตัวเลือกที่ 2', type: 3, required: true },
      { name: 'option3', description: 'ตัวเลือกที่ 3 (ไม่บังคับ)', type: 3, required: false },
      { name: 'option4', description: 'ตัวเลือกที่ 4 (ไม่บังคับ)', type: 3, required: false },
    ],
  },
  {
    name: 'roll',
    description: 'ทอยลูกเต๋าสุ่มตัวเลข 🎲',
    options: [
      {
        name: 'sides',
        description: 'จำนวนหน้าของลูกเต๋า (ค่าเริ่มต้น: 6)',
        type: 4, // INTEGER
        required: false,
        min_value: 2,
        max_value: 100000,
      },
      {
        name: 'count',
        description: 'จำนวนลูกเต๋าที่ทอย (1-20 ลูก, ค่าเริ่มต้น: 1)',
        type: 4, // INTEGER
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
        type: 3, // STRING
        required: true,
      },
    ],
  },
  {
    name: 'rps',
    description: 'เล่นเป่ายิ้งฉุบกับบอท ✊✋✌️',
  },
  {
    name: 'help',
    description: 'ดูรายการคำสั่งทั้งหมดของบอท',
  },
];

# 🤖 Discord Bot — Slash Commands & Interactive Buttons บน Vercel

บอท Discord แบบ **HTTP Interactions (Slash Commands + ปุ่มกดโต้ตอบ)** ที่ Deploy ขึ้น **Vercel** ได้ฟรี ไม่ต้องเปิดเครื่องหรือเช่า VPS ค้าง 24 ชั่วโมง พร้อมหน้า **Dashboard & ห้องจำลองแชทสด (Live Simulator)** ในตัว!

---

## ✨ คำสั่งทั้งหมด (12 Slash Commands)

| คำสั่ง | คำอธิบาย |
|--------|----------|
| `/ping` | เช็คสถานะและการตอบสนองของบอท (Ephemeral) |
| `/hello` | ทักทายบอทอย่างเป็นกันเอง |
| `/8ball [question]` | ถามลูกแก้ววิเศษทำนายดวง 🔮 |
| `/serverinfo` | ดูข้อมูลเซิร์ฟเวอร์และช่องแชทปัจจุบัน |
| `/userinfo [@user]` | ดูข้อมูลโปรไฟล์ผู้ใช้ วันสร้างบัญชี และยศ |
| `/say [message]` | ให้บอทพูดข้อความแทนคุณ (ป้องกันการแท็ก `@everyone` อัตโนมัติ) |
| `/poll [question] [option1] [option2] [option3?] [option4?]` | สร้างโพลโหวตแบบปุ่มกด นับคะแนนและแสดงหลอดเปอร์เซ็นต์สด 📊 |
| `/roll [sides?] [count?]` | ทอยลูกเต๋าสุ่มแต้ม เช่น D6, D20, 2d20 🎲 |
| `/coinflip` | โยนเหรียญเสี่ยงทายหัว-ก้อย พร้อมปุ่มกดโยนซ้ำ 🪙 |
| `/choose [choices]` | ช่วยสุ่มตัดสินใจจากตัวเลือก (คั่นด้วย `,`) 🎯 |
| `/rps` | ดวลเป่ายิ้งฉุบกับบอทผ่านปุ่มกด ✊✋✌️ |
| `/help` | ดูรายการคำสั่งทั้งหมดแบบแบ่งหมวดหมู่ |

---

## 🧪 ทดสอบบอทในเครื่องทันที (ไม่ต้องใช้ Token ก็ลองเล่นบนเว็บได้!)

```bash
npm install
npm run dev
```
จากนั้นเปิดเบราว์เซอร์ไปที่ `http://localhost:3000` เพื่อใช้งาน **ห้องจำลองแชท Discord สด** และรันชุดทดสอบอัตโนมัติได้ด้วยคำสั่ง:
```bash
npm test
```

---

## 🚀 ขั้นตอนเชื่อมต่อบอทเข้า Discord จริง (ทำตามทีละขั้น)

### ขั้นที่ 1: สร้าง Discord Application
1. ไปที่ [Discord Developer Portal](https://discord.com/developers/applications)
2. กด **New Application** → ตั้งชื่อบอท → กด **Create**
3. ในหน้า **General Information** คัดลอกค่า **Application ID** และ **Public Key** เก็บไว้
4. ไปที่เมนู **Bot** (แถบซ้าย) → กด **Reset Token** → คัดลอก **Bot Token** เก็บไว้เป็นความลับ

### ขั้นที่ 2: เชิญบอทเข้าเซิร์ฟเวอร์
- เปิดหน้าเว็บของโปรเจกต์ แล้ววาง **Application ID** ในกล่อง *"สร้างลิงก์เชิญบอท"* ได้เลย
- หรือไปที่ **OAuth2 → URL Generator** ใน Discord Developer Portal:
  - **Scopes**: `bot` และ `applications.commands`
  - **Bot Permissions**: `Send Messages`, `Embed Links`, `Use Slash Commands`

### ขั้นที่ 3: Deploy ขึ้น Vercel
1. Push โค้ดขึ้น GitHub แล้ว Import เข้า [Vercel](https://vercel.com/new)
2. ตั้งค่า **Environment Variables** บน Vercel ทั้ง 3 ตัว:
   - `DISCORD_APPLICATION_ID` = Application ID จากขั้นที่ 1
   - `DISCORD_PUBLIC_KEY` = Public Key จากขั้นที่ 1
   - `DISCORD_TOKEN` = Bot Token จากขั้นที่ 1
3. กด **Deploy** แล้วจด URL ที่ได้ เช่น `https://your-bot.vercel.app`

### ขั้นที่ 4: ตั้งค่า Interactions Endpoint URL
1. กลับไปที่ **Discord Developer Portal** → เมนู **General Information**
2. ช่อง **Interactions Endpoint URL** ให้ใส่:
   ```
   https://<ชื่อโปรเจกต์ของคุณ>.vercel.app/api/interactions
   ```
3. กด **Save Changes** (ระบบจะตรวจสอบลายเซ็น Ed25519 อัตโนมัติและบันทึกสำเร็จทันที)

### ขั้นที่ 5: ลงทะเบียนคำสั่ง Slash Commands
```bash
cp .env.example .env
# แก้ไขไฟล์ .env ใส่ค่าจริง (แนะนำใส่ DISCORD_GUILD_ID ของเซิร์ฟทดสอบเพื่อให้คำสั่งขึ้นทันที!)
npm run register
```

---

## 📁 โครงสร้างโปรเจกต์

```
├── api/
│   ├── interactions.js       ← Webhook Endpoint หลักสำหรับ Discord (ตรวจสอบ Ed25519 Signature)
│   └── simulate.js           ← API จำลองคำสั่งสำหรับหน้าเว็บ Dashboard
├── lib/
│   ├── commands.js           ← นิยามโครงสร้าง Slash Commands ทั้งหมด
│   └── bot.js                ← ลอจิกประมวลผลคำสั่งและปุ่มกดโต้ตอบ
├── scripts/
│   ├── register-commands.js  ← สคริปต์ลงทะเบียนคำสั่งกับ Discord API v10
│   └── dev-server.js         ← เซิร์ฟเวอร์จำลองการทำงานในเครื่อง
├── test/
│   └── bot.test.js           ← ชุดทดสอบอัตโนมัติ (Ed25519 + ทุกคำสั่ง + ปุ่มกด)
├── index.html                ← หน้า Dashboard, ตัวสร้างลิงก์เชิญบอท และห้องจำลองแชทสด
├── .env.example
├── package.json
└── vercel.json
```

---

## ➕ วิธีเพิ่มคำสั่งใหม่ด้วยตัวเอง

1. เพิ่มนิยามคำสั่งใน `lib/commands.js`
2. เพิ่ม `case 'ชื่อคำสั่ง':` ในฟังก์ชัน `handleSlashCommand` ที่ไฟล์ `lib/bot.js`
3. รัน `npm test` เพื่อตรวจสอบความถูกต้อง
4. รัน `npm run register` และ Deploy ขึ้น Vercel

---

## ❓ แก้ไขปัญหาเบื้องต้น

| อาการ | วิธีแก้ไข |
|-------|-----------|
| กด Save Interactions Endpoint ไม่ผ่าน | ตรวจสอบว่าใส่ `DISCORD_PUBLIC_KEY` บน Vercel ตรงกับหน้า General Information และ URL ลงท้ายด้วย `/api/interactions` |
| พิมพ์ `/` แล้วคำสั่งยังไม่ขึ้น | รัน `npm run register` อีกครั้ง (หากใส่ `DISCORD_GUILD_ID` ใน `.env` คำสั่งจะขึ้นทันทีไม่ต้องรอแคช) |
| เปิดลิงก์ `/api/interactions` ในเบราว์เซอร์ | หากขึ้น `"configured": true` แปลว่าพร้อมใช้งานบน Discord แล้ว! |

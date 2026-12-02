# ✨ Discord Bot v3.0 — AstrBot AI Agent Edition (30 Slash Commands • Vercel Serverless)

โปรเจกต์ **Discord Bot ภาษาไทยเต็มรูปแบบ (v3.0)** ที่ผสานความสามารถของ **AI Agent สไตล์ AstrBot** เข้ากับสถาปัตยกรรม **Serverless บน Vercel** รันฟรีตลอด 24 ชม. พร้อมหน้าเว็บ **Dashboard, ห้องทดลองแชท (Web ChatUI) และหน้าตั้งค่า AstrBot AI Studio**!

---

## 🧠 หมวดใหม่! AI Agent อัจฉริยะสไตล์ AstrBot (6 คำสั่งใหม่ — รวมทั้งหมด 30 คำสั่ง!)

- **`/ai [prompt] [persona]`** — คุยกับผู้ช่วย AI Agent อัจฉริยะ
  - **Built-in Agent Skills**: ตรวจจับคำถามและดึงข้อมูลสภาพอากาศสด, ราคาคริปโต USD/THB, คำนวณตัวเลขแม่นยำ, เวลาปัจจุบัน และค้นคลังความรู้ Wikipedia มาประกอบคำตอบให้อัตโนมัติ!
  - **Multi-turn Conversation + ปุ่มโต้ตอบ**: จำบริบทการคุยต่อเนื่อง พร้อมปุ่ม **💬 ถามต่อ (เปิดฟอร์ม Popup)**, **🎭 สลับบุคลิกตอบใหม่**, และ **🧹 ล้างความจำแชท**
  - **Deferred Response (`waitUntil`)**: ตอบสถานะ `"กำลังคิด..."` ทันทีภายใน `< 5ms` ไม่มีวันติด Timeout 3 วินาทีของ Discord!
- **`/persona [style]`** — สลับบุคลิกประจำตัวของ AI ได้ 5 สไตล์ (`✨ Astr`, `🐾 เนโกะจัง ~เมี๊ยว`, `💻 Senior Dev`, `🎓 อาจารย์เซนเซย์`, `🔥 เพื่อนซี้ปากแซ่บ`)
- **`/imagine [prompt] [style]`** — เสกภาพศิลปะด้วย AI (พิมพ์ภาษาไทยได้เลย บอทแปลเป็น Art Prompt อัตโนมัติ!) พร้อมปุ่มสุ่มวาดมุมใหม่
- **`/summarize [text] [format]`** — สรุปบทความยาวๆ หรือแชทประชุมให้สั้นกระชับในพริบตา
- **`/code [task] [language]`** — ผู้ช่วยเขียนโค้ด แก้บั๊ก และอธิบายโค้ดระดับโปร
- **`/aistatus`** — เช็คสถานะโมเดล AI ที่เชื่อมต่ออยู่และทักษะ Agent ทั้งหมด

### 🔌 รองรับหลากหลายค่าย AI (ใช้งานได้ทันทีแม้ไม่ใส่ API Key!)
- **ค่าเริ่มต้น**: มี **AstrBot Free AI** ในตัว ใช้งาน `/ai` และ `/imagine` บน Discord ได้ทันทีโดยไม่ต้องตั้งค่าคีย์เพิ่ม!
- **อัปเกรดความเร็วสูง (ไม่บังคับ)**: เพียงเพิ่ม `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENAI_API_KEY`, `DEEPSEEK_API_KEY`, หรือ `OPENROUTER_API_KEY` ใน Vercel Environment Variables บอทจะตรวจจับและสลับไปใช้คีย์ส่วนตัวให้อัตโนมัติทันที!

---

## 🎮 หมวดอื่นๆ อีก 24 คำสั่งครบเครื่อง
- **ทั่วไป & ข้อมูล**: `/ping`, `/hello`, `/help`, `/serverinfo`, `/userinfo`, `/rules`
- **ดูแลเซิร์ฟ & ฟอร์ม Popup**: `/rolepanel`, `/ticketpanel`, `/feedback`, `/announce`, `/poll`, `/say`
- **มินิเกม & กาชา**: `/gacha`, `/quiz`, `/team`, `/rps`, `/8ball`, `/roll`, `/coinflip`, `/choose`
- **ข้อมูลสดเรียลไทม์**: `/weather`, `/crypto`, `/translate`, `/calc`

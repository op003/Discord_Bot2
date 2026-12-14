import 'dotenv/config';
import fs from 'node:fs';
import readline from 'node:readline/promises';
import {
  extractMusicUrlFromText,
  resolveMusicTrack,
  getOrInitGuildMusic,
  buildKanopiMusicPlayerPayload,
} from '../lib/music.js';

/**
 * 🎧 Discord Music Voice & Auto-Link Worker (Lavalink v4 Multi-Node Auto-Failover)
 * รันด้วยคำสั่ง: `npm run music-bot`
 * หน้าที่:
 * 1. ดักจับลิงก์ Spotify & YouTube ที่ผู้ใช้คัดลอกมาวางในห้อง #╭・🎵・ขอเพลง โดยอัตโนมัติ (ไม่ต้องพิมพ์คำสั่ง /)
 * 2. พาบอทกระโดดเข้าห้องเสียง `🔊 『🎧』・ห้องฟังเพลง` และสตรีมเสียงเพลงคุณภาพสูงผ่าน Lavalink v4
 * 3. ซิงค์ปุ่มกด ⏸️ พักเพลง / ⏭️ ข้ามเพลง / ⏹️ ปิดเพลง / 🔊 ระดับเสียง จากการ์ด Kanopi แบบเรียลไทม์!
 */

async function ensureDiscordToken() {
  let token = process.env.DISCORD_TOKEN?.trim();
  if (token) return token;

  if (process.stdin.isTTY) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const entered = await rl.question(
      '🔑 ยังไม่พบ DISCORD_TOKEN ในไฟล์ .env ค่ะ — วาง Bot Token ตรงนี้แล้วกด Enter ได้เลยนะคะ: '
    );
    rl.close();
    token = entered.trim().replace(/^["']|["']$/g, '');
    if (token) {
      fs.appendFileSync('.env', `\nDISCORD_TOKEN=${token}\n`, { mode: 0o600 });
      console.log('✅ บันทึก DISCORD_TOKEN ลงไฟล์ .env เรียบร้อยแล้วค่ะ! (ครั้งต่อไปไม่ต้องวางใหม่แล้วนะคะ)');
      return token;
    }
  }

  console.error('❌ กรุณาตั้งค่า DISCORD_TOKEN ในไฟล์ .env ก่อนรัน npm run music-bot นะคะ');
  process.exit(1);
}

const TOKEN = await ensureDiscordToken();

const PUBLIC_LAVALINK_NODES = [
  ...(process.env.LAVALINK_HOST
    ? [
        {
          name: 'Custom Lavalink Node',
          host: process.env.LAVALINK_HOST.trim(),
          port: Number(process.env.LAVALINK_PORT || 443),
          password: (process.env.LAVALINK_PASSWORD || 'youshallnotpass').trim(),
          secure: process.env.LAVALINK_SECURE !== 'false',
        },
      ]
    : []),
  {
    name: 'MilloHost SEA (ใกล้ไทยที่สุด)',
    host: 'lava-v4.millohost.my.id',
    port: 443,
    password: 'https://discord.gg/mjS5J2K3ep',
    secure: true,
  },
  {
    name: 'Serenetia Global v4',
    host: 'lavalinkv4.serenetia.com',
    port: 443,
    password: 'https://seretia.link/discord',
    secure: true,
  },
  {
    name: 'CrateHost Official v4',
    host: 'lavalink-free.cratehost.in',
    port: 443,
    password: 'https://cratehost.in',
    secure: true,
  },
  {
    name: 'Nodelink Global v4',
    host: 'nodelink.gdjkhp.com',
    port: 443,
    password: 'youshallnotpass',
    secure: true,
  },
  {
    name: 'Naig Global v4',
    host: 'lavalink.naig.me',
    port: 443,
    password: 'naig1229',
    secure: true,
  },
];

let botUserId = null;
let gatewayWs = null;
let heartbeatTimer = null;
let lastSeq = null;

// Lavalink active connection
let activeNode = null;
let lavaSessionId = null;
let lavaWs = null;

// Voice states per guild
const userVoiceMap = new Map(); // `${guildId}:${userId}` -> channelId
const botVoiceCreds = new Map(); // guildId -> { sessionId, channelId, token, endpoint }
const voiceReadyWaiters = new Map(); // guildId -> resolve()
const channelMetaCache = new Map(); // channelId -> { name, guild_id }
const guildVoiceRoomCache = new Map(); // guildId -> default music voice channelId
const lastPlayerMessageId = new Map(); // guildId -> messageId
const activePlayingTitle = new Map(); // guildId -> title

function nodeBaseHttp(node) {
  return `${node.secure ? 'https' : 'http'}://${node.host}:${node.port}`;
}

function nodeBaseWs(node) {
  return `${node.secure ? 'wss' : 'ws'}://${node.host}:${node.port}/v4/websocket`;
}

async function discordRest(path, { method = 'GET', body = null } = {}) {
  const headers = { Authorization: `Bot ${TOKEN}` };
  if (body !== null) headers['Content-Type'] = 'application/json';
  const res = await fetch(`https://discord.com/api/v10${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function getChannelInfo(channelId) {
  if (channelMetaCache.has(channelId)) return channelMetaCache.get(channelId);
  const res = await discordRest(`/channels/${channelId}`);
  if (res.ok && res.data) {
    const info = {
      name: String(res.data.name || '').toLowerCase(),
      guildId: res.data.guild_id || null,
    };
    channelMetaCache.set(channelId, info);
    return info;
  }
  return { name: '', guildId: null };
}

async function findDefaultMusicVoiceChannel(guildId) {
  if (guildVoiceRoomCache.has(guildId)) return guildVoiceRoomCache.get(guildId);
  const res = await discordRest(`/guilds/${guildId}/channels`);
  if (res.ok && Array.isArray(res.data)) {
    const voiceChannels = res.data.filter((c) => c.type === 2);
    const preferred =
      voiceChannels.find((c) => /(ฟังเพลง|music|เพลง|🎧)/i.test(c.name || '')) ||
      voiceChannels[0] ||
      null;
    if (preferred) {
      guildVoiceRoomCache.set(guildId, preferred.id);
      return preferred.id;
    }
  }
  return null;
}

async function connectBestLavalinkNode() {
  if (lavaSessionId && activeNode) return activeNode;

  for (const node of PUBLIC_LAVALINK_NODES) {
    try {
      const infoRes = await fetch(`${nodeBaseHttp(node)}/v4/info`, {
        headers: { Authorization: node.password },
        signal: AbortSignal.timeout(4000),
      });
      if (!infoRes.ok) continue;

      const sessionId = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Lavalink WS timeout')), 5000);
        const ws = new WebSocket(nodeBaseWs(node), {
          headers: {
            Authorization: node.password,
            'User-Id': botUserId,
            'Client-Name': 'MahiMusicBot/3.6',
          },
        });

        ws.addEventListener('message', (ev) => {
          try {
            const msg = JSON.parse(String(ev.data));
            if (msg.op === 'ready' && msg.sessionId) {
              clearTimeout(timer);
              lavaWs = ws;
              resolve(msg.sessionId);
            }
          } catch {
            // ignore
          }
        });

        ws.addEventListener('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });

        ws.addEventListener('close', () => {
          if (activeNode === node) {
            lavaSessionId = null;
            activeNode = null;
          }
        });
      });

      activeNode = node;
      lavaSessionId = sessionId;
      console.log(`🎵 เชื่อมต่อเซิร์ฟเวอร์เสียง Lavalink สำเร็จ: ${node.name} (${node.host})`);
      return node;
    } catch {
      // ลองโหนดถัดไปอัตโนมัติ
    }
  }

  throw new Error('ไม่สามารถเชื่อมต่อโหนด Lavalink v4 ได้ในขณะนี้');
}

async function loadLavalinkTrack(node, trackMeta) {
  const tryIdentifier = async (identifier) => {
    const res = await fetch(
      `${nodeBaseHttp(node)}/v4/loadtracks?identifier=${encodeURIComponent(identifier)}`,
      {
        headers: { Authorization: node.password },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return null;
    const body = await res.json();
    if (body.loadType === 'track' && body.data?.encoded) return body.data;
    if (body.loadType === 'playlist' && body.data?.tracks?.[0]?.encoded) {
      return body.data.tracks[0];
    }
    if (body.loadType === 'search' && Array.isArray(body.data) && body.data[0]?.encoded) {
      return body.data[0];
    }
    return null;
  };

  // 1. ลองโหลดจาก URL ตรงก่อน (รองรับทั้ง YouTube และโหนดที่มีปลั๊กอิน LavaSrc Spotify)
  if (trackMeta.url && /^https?:\/\//i.test(trackMeta.url) && !trackMeta.url.includes('/results?')) {
    const direct = await tryIdentifier(trackMeta.url);
    if (direct) return direct;
  }

  // 2. สำหรับลิงก์ Spotify หรือชื่อเพลง ให้ค้นหาเสียงตรงรุ่นผ่าน ytsearch / ytmsearch / scsearch อัตโนมัติ!
  const searchQuery = `${trackMeta.title} ${trackMeta.author || ''}`.trim();
  for (const prefix of ['ytmsearch', 'ytsearch', 'scsearch']) {
    const found = await tryIdentifier(`${prefix}:${searchQuery}`);
    if (found) return found;
  }

  return null;
}

async function joinDiscordVoiceChannel(guildId, voiceChannelId) {
  if (!gatewayWs || gatewayWs.readyState !== WebSocket.OPEN) {
    throw new Error('Gateway WebSocket ยังไม่พร้อม');
  }

  const existing = botVoiceCreds.get(guildId);
  if (existing?.token && existing?.endpoint && existing?.sessionId && existing?.channelId === voiceChannelId) {
    return existing;
  }

  gatewayWs.send(
    JSON.stringify({
      op: 4, // VOICE_STATE_UPDATE
      d: {
        guild_id: guildId,
        channel_id: voiceChannelId,
        self_mute: false,
        self_deaf: true,
      },
    })
  );

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      voiceReadyWaiters.delete(guildId);
      reject(new Error('รอข้อมูลเชื่อมต่อห้องเสียงจาก Discord เกินเวลา'));
    }, 6000);

    voiceReadyWaiters.set(guildId, (creds) => {
      clearTimeout(timer);
      resolve(creds);
    });
  });
}

function leaveDiscordVoiceChannel(guildId) {
  if (gatewayWs && gatewayWs.readyState === WebSocket.OPEN) {
    gatewayWs.send(
      JSON.stringify({
        op: 4,
        d: { guild_id: guildId, channel_id: null, self_mute: false, self_deaf: true },
      })
    );
  }
  botVoiceCreds.delete(guildId);
  activePlayingTitle.delete(guildId);
}

async function updateLavalinkPlayer(guildId, body) {
  const node = await connectBestLavalinkNode();
  const res = await fetch(
    `${nodeBaseHttp(node)}/v4/sessions/${lavaSessionId}/players/${guildId}?noReplace=false`,
    {
      method: 'PATCH',
      headers: {
        Authorization: node.password,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6000),
    }
  );
  return res.ok;
}

async function playTrackInVoice(guildId, voiceChannelId, trackMeta, volume = 80) {
  const creds = await joinDiscordVoiceChannel(guildId, voiceChannelId);
  const node = await connectBestLavalinkNode();
  const lavaTrack = await loadLavalinkTrack(node, trackMeta);

  if (!lavaTrack?.encoded) {
    console.warn(`⚠️ ไม่พบสตรีมเสียงสำหรับเพลง: ${trackMeta.title}`);
    return false;
  }

  if (lavaTrack.info?.artworkUrl && !trackMeta.artworkUrl) {
    trackMeta.artworkUrl = lavaTrack.info.artworkUrl;
  }

  await updateLavalinkPlayer(guildId, {
    track: { encoded: lavaTrack.encoded },
    volume,
    paused: false,
    voice: {
      token: creds.token,
      endpoint: creds.endpoint,
      sessionId: creds.sessionId,
      channelId: voiceChannelId,
    },
  });

  activePlayingTitle.set(guildId, trackMeta.title);
  console.log(`▶️ กำลังเล่นเสียงจริงในห้องเสียง: ${trackMeta.title}`);
  return true;
}

/**
 * ซิงค์สถานะจากการ์ด Kanopi (กรณีผู้ใช้กดปุ่ม ⏸️ / ⏭️ / ⏹️ / 🔊 หรือสั่ง /play ผ่านฝั่ง Vercel)
 */
async function syncVoiceFromKanopiEmbed(guildId, embed) {
  if (!embed?.description) return;
  const desc = embed.description;

  if (desc.includes('ยังไม่มีเพลงกำลังเล่นอยู่ในขณะนี้') || desc.includes('ปิดเพลงและล้างคิว')) {
    if (lavaSessionId && activeNode) {
      await fetch(`${nodeBaseHttp(activeNode)}/v4/sessions/${lavaSessionId}/players/${guildId}`, {
        method: 'DELETE',
        headers: { Authorization: activeNode.password },
      }).catch(() => {});
    }
    leaveDiscordVoiceChannel(guildId);
    return;
  }

  const isPaused = desc.includes('พักการเล่นเพลงชั่วคราว');
  const titleMatch = desc.match(/```\n?([\s\S]*?)\n?```/);
  const authorMatch = desc.match(/เจ้าของเพลง:\s*`([^`]+)`/);
  const voiceMatch = desc.match(/ห้องเสียง:\s*<#(\d+)>/);
  const volMatch = (embed.footer?.text || '').match(/ระดับเสียง\s*(\d+)%/);
  const volume = volMatch ? Number.parseInt(volMatch[1], 10) : 80;

  const title = titleMatch?.[1]?.trim();
  const author = authorMatch?.[1]?.trim() || '';
  if (!title) return;

  const targetVoiceId = voiceMatch?.[1] || (await findDefaultMusicVoiceChannel(guildId));
  if (!targetVoiceId) return;

  if (activePlayingTitle.get(guildId) !== title) {
    await playTrackInVoice(guildId, targetVoiceId, { title, author, url: '' }, volume).catch(
      (err) => console.error('[Voice Sync Error]', err.message)
    );
  } else if (lavaSessionId && activeNode) {
    await updateLavalinkPlayer(guildId, { paused: isPaused, volume }).catch(() => {});
  }
}

function connectDiscordGateway() {
  const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');
  gatewayWs = ws;

  ws.addEventListener('message', async (event) => {
    const payload = JSON.parse(String(event.data));
    const { op, t, s, d } = payload;
    if (s !== null && s !== undefined) lastSeq = s;

    if (op === 10) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = setInterval(() => {
        ws.send(JSON.stringify({ op: 1, d: lastSeq }));
      }, d.heartbeat_interval);

      // GUILDS (1) | GUILD_VOICE_STATES (128) | GUILD_MESSAGES (512) | MESSAGE_CONTENT (32768) = 33409
      ws.send(
        JSON.stringify({
          op: 2,
          d: {
            token: TOKEN,
            intents: 33409,
            properties: { os: 'linux', browser: 'mahi-music', device: 'mahi-music' },
          },
        })
      );
    }

    if (t === 'READY') {
      botUserId = d.user?.id;
      console.log(
        `🎧 ระบบบอทเพลงเสียงสดออนไลน์แล้วในชื่อ ${d.user?.username}! (วางลิงก์ Spotify / YouTube ในห้อง #ขอเพลง ได้เลยค่ะ)`
      );
      connectBestLavalinkNode().catch((e) => console.warn('⚠️ เตรียม Lavalink:', e.message));
    }

    if (t === 'GUILD_CREATE' && Array.isArray(d?.voice_states)) {
      for (const vs of d.voice_states) {
        if (vs.channel_id) {
          userVoiceMap.set(`${d.id}:${vs.user_id}`, vs.channel_id);
        }
      }
    }

    if (t === 'VOICE_STATE_UPDATE' && d?.guild_id) {
      if (d.channel_id) {
        userVoiceMap.set(`${d.guild_id}:${d.user_id}`, d.channel_id);
      } else {
        userVoiceMap.delete(`${d.guild_id}:${d.user_id}`);
      }

      if (d.user_id === botUserId) {
        const cur = botVoiceCreds.get(d.guild_id) || {};
        cur.sessionId = d.session_id;
        cur.channelId = d.channel_id;
        botVoiceCreds.set(d.guild_id, cur);
        if (cur.token && cur.endpoint && cur.sessionId && voiceReadyWaiters.has(d.guild_id)) {
          const resolve = voiceReadyWaiters.get(d.guild_id);
          voiceReadyWaiters.delete(d.guild_id);
          resolve(cur);
        }
      }
    }

    if (t === 'VOICE_SERVER_UPDATE' && d?.guild_id) {
      const cur = botVoiceCreds.get(d.guild_id) || {};
      cur.token = d.token;
      cur.endpoint = d.endpoint;
      botVoiceCreds.set(d.guild_id, cur);
      if (cur.token && cur.endpoint && cur.sessionId && voiceReadyWaiters.has(d.guild_id)) {
        const resolve = voiceReadyWaiters.get(d.guild_id);
        voiceReadyWaiters.delete(d.guild_id);
        resolve(cur);
      }
    }

    // ซิงค์เมื่อฝั่ง Vercel อัปเดตการ์ดเครื่องเล่นเพลง
    if ((t === 'MESSAGE_CREATE' || t === 'MESSAGE_UPDATE') && d?.author?.id === botUserId) {
      if (d.guild_id && Array.isArray(d.embeds) && d.embeds[0]) {
        await syncVoiceFromKanopiEmbed(d.guild_id, d.embeds[0]);
      }
      return;
    }

    // ดักจับลิงก์เพลง Spotify / YouTube ที่ผู้ใช้คัดลอกมาวางในห้อง #ขอเพลง โดยตรง!
    if (t === 'MESSAGE_CREATE' && d && !d.author?.bot && d.guild_id && d.content) {
      const musicUrl = extractMusicUrlFromText(d.content);
      const { name: chName } = await getChannelInfo(d.channel_id);
      const isMusicRoom = /(ขอเพลง|music|เพลง|song)/i.test(chName);

      if (!isMusicRoom) return;
      if (!musicUrl && d.content.trim().length < 2) return;

      const userVoiceId =
        userVoiceMap.get(`${d.guild_id}:${d.author.id}`) ||
        (await findDefaultMusicVoiceChannel(d.guild_id));

      const state = getOrInitGuildMusic(d.guild_id);
      if (userVoiceId) state.voiceChannelId = userVoiceId;

      const requesterName = d.member?.nick || d.author.global_name || d.author.username || 'เพื่อน';
      const track = await resolveMusicTrack(
        musicUrl || d.content.trim(),
        d.author.id,
        requesterName
      );

      const wasEmpty = state.queue.length === 0;
      state.queue.push(track);
      if (wasEmpty) {
        state.currentIndex = 0;
        state.paused = false;
      }

      if (userVoiceId && wasEmpty) {
        await playTrackInVoice(d.guild_id, userVoiceId, track, state.volume).catch((err) =>
          console.error('[Play Error]', err.message)
        );
      }

      const cardPayload = buildKanopiMusicPlayerPayload(
        d.guild_id,
        wasEmpty ? null : `✅ เพิ่มเพลง **${track.title}** เข้าคิวลำดับที่ **#${state.queue.length}** แล้วค่ะ!`
      );

      const prevMsgId = lastPlayerMessageId.get(d.guild_id);
      if (prevMsgId) {
        const edited = await discordRest(`/channels/${d.channel_id}/messages/${prevMsgId}`, {
          method: 'PATCH',
          body: cardPayload,
        });
        if (edited.ok) return;
      }

      const posted = await discordRest(`/channels/${d.channel_id}/messages`, {
        method: 'POST',
        body: cardPayload,
      });
      if (posted.ok && posted.data?.id) {
        lastPlayerMessageId.set(d.guild_id, posted.data.id);
      }
    }
  });

  ws.addEventListener('close', (ev) => {
    console.warn(`⚠️ Discord Gateway ปิดการเชื่อมต่อ (${ev.code}) — กำลังเชื่อมต่อใหม่ใน 4 วินาที...`);
    clearInterval(heartbeatTimer);
    setTimeout(connectDiscordGateway, 4000);
  });
}

connectDiscordGateway();

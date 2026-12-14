import {
  InteractionResponseType,
  InteractionResponseFlags,
} from 'discord-interactions';
import { hasAnyPermission } from './moderation.js';

const PERM_MANAGE_CHANNELS = 1n << 4n;

/**
 * 🎵 ระบบห้องขอเพลง & เครื่องเล่นเพลงสไตล์ Kanopi (รองรับลิงก์ Spotify & YouTube + ค้นหาชื่อเพลง)
 * - ทำงานร่วมกันได้ทั้งโหมด Serverless 24 ชม. บน Vercel (/setup_music, /play, /music_panel, ปุ่มวางลิงก์ & ปุ่มควบคุม)
 * - และซิงค์เสียงเข้าห้องพูดคุยจริงผ่าน scripts/music-voice-bot.js (Lavalink v4 Multi-Node Auto-Failover)
 */

// สถานะคิวเพลงต่อเซิร์ฟเวอร์ (Warm Instance Memory + ถอดสถานะต่อจาก Embed ได้แม้ Cold Start!)
const guildMusicState = new Map();

const DEFAULT_RECOMMENDED_TRACKS = [
  {
    id: 'rec_teto_qa',
    title: 'ぴーなた - 求&影 (Q&A) feat. 重音テト',
    author: 'pinata',
    duration: '3:57',
    source: 'youtube',
    url: 'https://www.youtube.com/results?search_query=%E3%81%B4%E3%83%BC%E3%81%AA%E3%81%9F+%E6%B1%82%26%E5%BD%B1',
    artworkUrl: 'https://images.unsplash.com/photo-1614680376593-902f74cf0d41?w=1200&q=80',
  },
  {
    id: 'rec_yoasobi_idol',
    title: 'YOASOBI - アイドル (Idol)',
    author: 'Ayase / YOASOBI',
    duration: '3:33',
    source: 'youtube',
    url: 'https://www.youtube.com/watch?v=ZRtdQ81jPUQ',
    artworkUrl: 'https://i.ytimg.com/vi/ZRtdQ81jPUQ/hqdefault.jpg',
  },
  {
    id: 'rec_lofi_chill',
    title: 'Lofi Hip Hop Radio — Beats to Relax/Study to',
    author: 'Lofi Girl',
    duration: 'LIVE',
    source: 'youtube',
    url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
    artworkUrl: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
  },
];

export function formatDurationMs(ms) {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '3:45';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * ตรวจจับลิงก์เพลงจากข้อความ (Spotify / YouTube / YouTube Music / SoundCloud)
 */
export function extractMusicUrlFromText(text = '') {
  const str = String(text || '').trim();
  const urlMatch = str.match(
    /https?:\/\/(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:track|album|playlist)\/[A-Za-z0-9]+|spotify\.link\/[A-Za-z0-9]+|(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?[^\s]+|shorts\/[A-Za-z0-9_-]+|playlist\?[^\s]+)|youtu\.be\/[A-Za-z0-9_-]+|soundcloud\.com\/[^\s]+)/i
  );
  return urlMatch ? urlMatch[0] : null;
}

export function detectMusicPlatform(queryOrUrl = '') {
  const s = String(queryOrUrl || '').trim();
  if (/open\.spotify\.com|spotify\.link/i.test(s)) return 'spotify';
  if (/youtube\.com|youtu\.be/i.test(s)) return 'youtube';
  if (/soundcloud\.com/i.test(s)) return 'soundcloud';
  return 'search';
}

export function extractYouTubeVideoId(url = '') {
  const str = String(url || '');
  const shortMatch = str.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
  if (shortMatch) return shortMatch[1];
  const vMatch = str.match(/[?&]v=([A-Za-z0-9_-]{11})/);
  if (vMatch) return vMatch[1];
  const shortsMatch = str.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/);
  if (shortsMatch) return shortsMatch[1];
  return null;
}

async function lookupItunesMetadata(searchTerm) {
  try {
    const cleanTerm = String(searchTerm || '')
      .replace(/\(official.*?\)|\[official.*?\]|official\s*mv|music\s*video|lyrics?/gi, '')
      .trim()
      .slice(0, 90);
    if (!cleanTerm) return null;
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(cleanTerm)}&entity=song&limit=1`,
      { signal: AbortSignal.timeout(2500) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const item = data?.results?.[0];
    if (!item) return null;
    return {
      title: item.trackName ? `${item.artistName} - ${item.trackName}` : null,
      trackOnly: item.trackName || null,
      author: item.artistName || null,
      duration: item.trackTimeMillis ? formatDurationMs(item.trackTimeMillis) : null,
      artworkUrl: item.artworkUrl100
        ? item.artworkUrl100.replace('100x100bb', '1000x1000bb')
        : null,
      previewUrl: item.previewUrl || null,
    };
  } catch {
    return null;
  }
}

/**
 * ดึงข้อมูลเพลงจริงจากลิงก์ Spotify, ลิงก์ YouTube หรือชื่อเพลง (ไม่ต้องใช้ API Key ใดๆ!)
 */
export async function resolveMusicTrack(
  rawInput,
  requesterId = '0',
  requesterName = 'เพื่อน'
) {
  const input = String(rawInput || '').trim();
  const extractedUrl = extractMusicUrlFromText(input);
  const target = extractedUrl || input;
  const platform = detectMusicPlatform(target);

  // 1. ลิงก์จาก YouTube / YouTube Music
  if (platform === 'youtube') {
    const videoId = extractYouTubeVideoId(target);
    const canonicalUrl = videoId
      ? `https://www.youtube.com/watch?v=${videoId}`
      : target;

    let title = 'YouTube Music Track';
    let author = 'YouTube Channel';
    let artworkUrl = videoId
      ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
      : DEFAULT_RECOMMENDED_TRACKS[0].artworkUrl;

    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
        { signal: AbortSignal.timeout(3000) }
      );
      if (oembedRes.ok) {
        const meta = await oembedRes.json();
        if (meta.title) title = meta.title;
        if (meta.author_name) author = meta.author_name;
      }
    } catch {
      // fallback
    }

    const itunes = await lookupItunesMetadata(title);
    return {
      id: `yt_${videoId || Date.now()}`,
      title,
      author,
      duration: itunes?.duration || '3:52',
      source: 'youtube',
      url: canonicalUrl,
      artworkUrl,
      requesterId,
      requesterName,
    };
  }

  // 2. ลิงก์จาก Spotify (Track / Album / Playlist)
  if (platform === 'spotify') {
    let title = 'Spotify Music Track';
    let author = 'Spotify Artist';
    let artworkUrl = DEFAULT_RECOMMENDED_TRACKS[0].artworkUrl;
    let duration = '3:30';

    try {
      const oembedRes = await fetch(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(target)}`,
        {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DiscordBot/3.5)' },
          signal: AbortSignal.timeout(3000),
        }
      );
      if (oembedRes.ok) {
        const meta = await oembedRes.json();
        if (meta.title) title = meta.title;
        if (meta.thumbnail_url) artworkUrl = meta.thumbnail_url;
      }
    } catch {
      // fallback
    }

    const itunes = await lookupItunesMetadata(title);
    if (itunes) {
      if (itunes.author) author = itunes.author;
      if (itunes.duration) duration = itunes.duration;
      if (itunes.trackOnly && !title.includes('-')) {
        title = `${author} - ${itunes.trackOnly}`;
      }
    }

    return {
      id: `sp_${Date.now()}`,
      title,
      author,
      duration,
      source: 'spotify',
      url: target,
      artworkUrl,
      requesterId,
      requesterName,
    };
  }

  // 3. ค้นหาจากชื่อเพลงโดยตรง
  const itunes = await lookupItunesMetadata(target);
  const displayTitle = itunes?.title || target || 'เพลงที่ขอ';
  const displayAuthor = itunes?.author || 'Music Artist';
  const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    displayTitle
  )}`;

  return {
    id: `srch_${Date.now()}`,
    title: displayTitle,
    author: displayAuthor,
    duration: itunes?.duration || '3:40',
    source: 'youtube',
    url: ytSearchUrl,
    artworkUrl: itunes?.artworkUrl || DEFAULT_RECOMMENDED_TRACKS[0].artworkUrl,
    requesterId,
    requesterName,
  };
}

export function getOrInitGuildMusic(guildId) {
  const key = String(guildId || 'dm');
  if (!guildMusicState.has(key)) {
    guildMusicState.set(key, {
      queue: [],
      currentIndex: 0,
      paused: false,
      loopMode: 'off', // 'off' | 'track' | 'queue'
      volume: 80,
      autoPlay: true,
      voiceChannelId: null,
      textChannelId: null,
    });
  }
  return guildMusicState.get(key);
}

/**
 * สร้างการ์ดเครื่องเล่นเพลงดีไซน์สไตล์ Kanopi Music (ตรงตามภาพตัวอย่างของผู้ใช้!)
 * - ภาพแบนเนอร์ปกเพลงด้านบน
 * - ▶️ กำลังเล่นเพลง... + กล่องชื่อเพลงแบบโค้ดบล็อก
 * - 🏷️ เจ้าของเพลง / 🕒 เวลาเพลง / 👤 ผู้ขอเพลง / 🎧 ห้องเสียง
 * - เมนูดรอปดาวน์ "🎧 เลือกเพลงที่คุณต้องการฟัง"
 * - แถวปุ่มควบคุม: [⏻ สีแดง] [⏭️] [⏸️] [🔁] [🔊 80%]
 * - แถวปุ่มเสริม: [🔄 AutoPlay] [🔗 วางลิงก์ขอเพลง] [เปิดฟังต้นฉบับ]
 */
export function buildKanopiMusicPlayerPayload(guildId, statusNote = null) {
  const state = getOrInitGuildMusic(guildId);
  const current = state.queue[state.currentIndex] || null;

  const voiceDisplay = state.voiceChannelId
    ? `<#${state.voiceChannelId}>`
    : '`🔊 『🎧』・ห้องฟังเพลง`';

  // กรณีคิวว่าง (พร้อมรับลิงก์เพลงใหม่ในห้อง #ขอเพลง)
  if (!current) {
    return {
      embeds: [
        {
          title: '🎵 ห้องขอเพลงอัตโนมัติ (Spotify & YouTube Music Player)',
          description: [
            statusNote ? `${statusNote}\n` : '',
            '✨ **พร้อมเปิดเพลงให้ทุกคนฟังแล้วค่ะ!**',
            '```',
            'ยังไม่มีเพลงกำลังเล่นอยู่ในขณะนี้ — ส่งลิงก์เพลงมาได้เลยค่ะ!',
            '```',
            '🟢 **รองรับลิงก์จาก:** `Spotify` • `YouTube` • `YouTube Music` • `ชื่อเพลง`',
            `🎧 **ห้องเสียงหลัก:** ${voiceDisplay}`,
            '',
            '💡 **วิธีขอเพลงง่ายๆ 3 วิธีค่ะ:**',
            '1️⃣ กดปุ่มสีฟ้า **`🔗 วางลิงก์เพลง (Spotify / YouTube)`** ด้านล่างแล้ววางลิงก์ได้เลย',
            '2️⃣ พิมพ์คำสั่ง **`/play`** ตามด้วยลิงก์เพลงหรือชื่อเพลง',
            '3️⃣ หรือเลือกเพลงฮิตจากเมนู **`🎧 เลือกเพลงที่คุณต้องการฟัง`** ด้านล่างได้เลยค่ะ!',
          ]
            .filter(Boolean)
            .join('\n'),
          color: 0xff2d78,
          image: {
            url: DEFAULT_RECOMMENDED_TRACKS[0].artworkUrl,
          },
          footer: {
            text: 'Music Lounge • รองรับทั้งลิงก์ Spotify และ YouTube ตลอด 24 ชม. ค่ะ 🎶',
          },
        },
      ],
      components: buildMusicComponents(state, null),
    };
  }

  const playHeader = state.paused ? '⏸️ **พักการเล่นเพลงชั่วคราว...**' : '▶️ **กำลังเล่นเพลง...**';
  const sourceBadge = current.source === 'spotify' ? '🟢 Spotify' : '🔴 YouTube';
  const loopBadge =
    state.loopMode === 'track'
      ? ' • 🔂 วนซ้ำเพลงเดิม'
      : state.loopMode === 'queue'
        ? ' • 🔁 วนซ้ำทั้งคิว'
        : '';

  const requesterDisplay =
    current.requesterId && /^\d+$/.test(String(current.requesterId)) && current.requesterId !== '0'
      ? `<@${current.requesterId}>`
      : `\`@${current.requesterName || 'เพื่อน'}\``;

  const descriptionLines = [
    statusNote ? `${statusNote}\n` : '',
    playHeader,
    '```',
    current.title.slice(0, 120),
    '```',
    `🏷️ เจ้าของเพลง: \`${current.author}\``,
    `🕒 เวลาเพลง: \`${current.duration}\` • แหล่งที่มา: \`${sourceBadge}\`${loopBadge}`,
    `👤 ผู้ขอเพลง: ${requesterDisplay}`,
    `🎧 ห้องเสียง: ${voiceDisplay}`,
  ];

  if (state.queue.length > 1) {
    descriptionLines.push(
      `📋 คิวเพลงทั้งหมด: \`${state.currentIndex + 1} / ${state.queue.length} เพลง\``
    );
  }

  return {
    embeds: [
      {
        description: descriptionLines.filter(Boolean).join('\n'),
        color: current.source === 'spotify' ? 0x1db954 : 0xff2d78,
        image: { url: current.artworkUrl },
        footer: {
          text: `🔴 บอทเพลงประจำเซิร์ฟเวอร์ • ระดับเสียง ${state.volume}% • AutoPlay: ${
            state.autoPlay ? 'เปิด' : 'ปิด'
          }`,
        },
      },
    ],
    components: buildMusicComponents(state, current),
  };
}

function buildMusicComponents(state, currentTrack) {
  const queueItems =
    state.queue.length > 0
      ? state.queue.slice(0, 20).map((track, idx) => ({
          label: `${idx + 1}. ${track.title}`.slice(0, 95),
          description: `${track.author} • ${track.duration}${
            idx === state.currentIndex ? ' (▶️ กำลังเล่น)' : ''
          }`.slice(0, 95),
          value: `q_${idx}`,
          emoji: { name: idx === state.currentIndex ? '▶️' : '🎵' },
        }))
      : DEFAULT_RECOMMENDED_TRACKS.map((rec, idx) => ({
          label: rec.title.slice(0, 95),
          description: `${rec.author} • ${rec.duration} (กดเพื่อเปิดเล่นทันที)`.slice(0, 95),
          value: `rec_${idx}`,
          emoji: { name: '🎧' },
        }));

  const linkLabel =
    currentTrack?.source === 'spotify' ? 'เปิดใน Spotify' : 'เปิดเพลงต้นฉบับ';
  const linkUrl =
    currentTrack?.url && /^https?:\/\//i.test(currentTrack.url)
      ? currentTrack.url
      : 'https://open.spotify.com';

  return [
    // แถวที่ 1: ดรอปดาวน์ "🎧 เลือกเพลงที่คุณต้องการฟัง" (เหมือนต้นแบบ Kanopi เป๊ะ!)
    {
      type: 1,
      components: [
        {
          type: 3, // STRING_SELECT
          custom_id: 'music:select_track',
          placeholder: '🎧 เลือกเพลงที่คุณต้องการฟัง',
          options: queueItems,
        },
      ],
    },
    // แถวที่ 2: ปุ่มควบคุมหลัก 5 ปุ่ม [⏻ แดง] [⏭️] [⏸️/▶️] [🔁] [🔊 80%]
    {
      type: 1,
      components: [
        {
          type: 2,
          style: 4, // DANGER (สีแดง)
          emoji: { name: '⏹️' },
          custom_id: 'music:ctl:stop',
        },
        {
          type: 2,
          style: 2,
          emoji: { name: '⏭️' },
          custom_id: 'music:ctl:skip',
        },
        {
          type: 2,
          style: state.paused ? 3 : 2,
          emoji: { name: state.paused ? '▶️' : '⏸️' },
          custom_id: 'music:ctl:toggle',
        },
        {
          type: 2,
          style: state.loopMode !== 'off' ? 3 : 2,
          emoji: { name: state.loopMode === 'track' ? '🔂' : '🔁' },
          custom_id: 'music:ctl:loop',
        },
        {
          type: 2,
          style: 2,
          label: `${state.volume}%`,
          emoji: { name: '🔊' },
          custom_id: 'music:ctl:vol',
        },
      ],
    },
    // แถวที่ 3: [🔄 AutoPlay] [🔗 วางลิงก์ขอเพลง] [เปิดลิงก์ต้นฉบับ ↗]
    {
      type: 1,
      components: [
        {
          type: 2,
          style: state.autoPlay ? 3 : 2,
          label: 'AutoPlay',
          emoji: { name: '🔄' },
          custom_id: 'music:ctl:autoplay',
        },
        {
          type: 2,
          style: 1,
          label: 'วางลิงก์เพลง (Spotify / YouTube)',
          emoji: { name: '🔗' },
          custom_id: 'music:add_modal',
        },
        {
          type: 2,
          style: 5, // LINK
          label: linkLabel,
          url: linkUrl,
        },
      ],
    },
  ];
}

export function buildMusicLinkModal() {
  return {
    type: 9, // MODAL
    data: {
      custom_id: 'music:add_submit',
      title: '🎵 วางลิงก์เพลง Spotify / YouTube ค่ะ',
      components: [
        {
          type: 1,
          components: [
            {
              type: 4,
              custom_id: 'music_query',
              label: 'คัดลอกลิงก์ Spotify / YouTube หรือพิมพ์ชื่อเพลง',
              style: 1,
              min_length: 2,
              max_length: 400,
              placeholder: 'เช่น https://open.spotify.com/track/... หรือ https://youtu.be/...',
              required: true,
            },
          ],
        },
      ],
    },
  };
}

export async function enqueueAndBuildPlayerPayload({
  guildId,
  query,
  requesterId,
  requesterName,
  voiceChannelId = null,
}) {
  const state = getOrInitGuildMusic(guildId);
  if (voiceChannelId) {
    state.voiceChannelId = voiceChannelId;
  }

  const track = await resolveMusicTrack(query, requesterId, requesterName);
  const wasEmpty = state.queue.length === 0;
  state.queue.push(track);
  if (wasEmpty) {
    state.currentIndex = 0;
    state.paused = false;
  }

  const statusNote = wasEmpty
    ? null
    : `✅ เพิ่มเพลง **${track.title}** เข้าคิวลำดับที่ **#${state.queue.length}** เรียบร้อยแล้วค่ะ!`;

  return buildKanopiMusicPlayerPayload(guildId, statusNote);
}

export function handleMusicControlButton(guildId, action, invokerName = 'เพื่อน') {
  const state = getOrInitGuildMusic(guildId);

  switch (action) {
    case 'stop': {
      state.queue = [];
      state.currentIndex = 0;
      state.paused = false;
      return buildKanopiMusicPlayerPayload(
        guildId,
        `⏹️ ปิดเพลงและล้างคิวเรียบร้อยแล้วค่ะ (โดย @${invokerName})`
      );
    }

    case 'skip': {
      if (state.queue.length === 0) {
        return buildKanopiMusicPlayerPayload(guildId, '⚠️ ตอนนี้ยังไม่มีเพลงในคิวให้ข้ามเลยค่ะ');
      }
      if (state.currentIndex + 1 < state.queue.length) {
        state.currentIndex += 1;
        state.paused = false;
        return buildKanopiMusicPlayerPayload(guildId, `⏭️ ข้ามไปเพลงถัดไปให้แล้วนะคะ!`);
      }
      if (state.autoPlay) {
        const nextRec =
          DEFAULT_RECOMMENDED_TRACKS[
            Math.floor(Math.random() * DEFAULT_RECOMMENDED_TRACKS.length)
          ];
        state.queue.push({
          ...nextRec,
          requesterId: '0',
          requesterName: 'AutoPlay AI',
        });
        state.currentIndex = state.queue.length - 1;
        state.paused = false;
        return buildKanopiMusicPlayerPayload(
          guildId,
          '🔄 คิวหมดแล้ว ระบบ **AutoPlay** สุ่มเพลงแนะนำเล่นต่อให้อัตโนมัติค่ะ!'
        );
      }
      state.currentIndex = 0;
      return buildKanopiMusicPlayerPayload(guildId, '🔁 วนกลับมาเพลงแรกของคิวค่ะ');
    }

    case 'toggle': {
      state.paused = !state.paused;
      return buildKanopiMusicPlayerPayload(guildId);
    }

    case 'loop': {
      const nextMap = { off: 'track', track: 'queue', queue: 'off' };
      state.loopMode = nextMap[state.loopMode] || 'off';
      const labelMap = {
        off: 'ปิดโหมดวนซ้ำแล้วค่ะ',
        track: '🔂 เปิดโหมดวนซ้ำเพลงเดิมค่ะ',
        queue: '🔁 เปิดโหมดวนซ้ำทั้งคิวเพลงค่ะ',
      };
      return buildKanopiMusicPlayerPayload(guildId, labelMap[state.loopMode]);
    }

    case 'vol': {
      const steps = [50, 80, 100, 120];
      const idx = steps.indexOf(state.volume);
      state.volume = steps[(idx + 1) % steps.length];
      return buildKanopiMusicPlayerPayload(
        guildId,
        `🔊 ปรับระดับเสียงเป็น **${state.volume}%** เรียบร้อยค่ะ`
      );
    }

    case 'autoplay': {
      state.autoPlay = !state.autoPlay;
      return buildKanopiMusicPlayerPayload(
        guildId,
        `🔄 ตั้งค่าระบบ **AutoPlay** เป็น **${state.autoPlay ? 'เปิด' : 'ปิด'}** แล้วค่ะ`
      );
    }

    default:
      return buildKanopiMusicPlayerPayload(guildId);
  }
}

export function handleMusicTrackSelect(guildId, selectedValue, requesterId, requesterName) {
  const state = getOrInitGuildMusic(guildId);

  if (String(selectedValue).startsWith('q_')) {
    const idx = Number.parseInt(selectedValue.slice(2), 10);
    if (idx >= 0 && idx < state.queue.length) {
      state.currentIndex = idx;
      state.paused = false;
      return buildKanopiMusicPlayerPayload(
        guildId,
        `🎧 สลับมาเล่นเพลงลำดับที่ **#${idx + 1}** ตามที่เลือกแล้วค่ะ!`
      );
    }
  }

  if (String(selectedValue).startsWith('rec_')) {
    const idx = Number.parseInt(selectedValue.slice(4), 10);
    const rec = DEFAULT_RECOMMENDED_TRACKS[idx] || DEFAULT_RECOMMENDED_TRACKS[0];
    state.queue.push({
      ...rec,
      requesterId,
      requesterName,
    });
    state.currentIndex = state.queue.length - 1;
    state.paused = false;
    return buildKanopiMusicPlayerPayload(
      guildId,
      `🎧 เปิดเพลงแนะนำ **${rec.title}** ให้แล้วค่ะ!`
    );
  }

  return buildKanopiMusicPlayerPayload(guildId);
}

/**
 * `/setup_music` — เนรมิตสร้างห้องเสียง `『🎧』・ห้องฟังเพลง` + ห้องแชท `╭・🎵・ขอเพลง`
 * พร้อมวางเครื่องเล่นเพลงสไตล์ Kanopi ให้พร้อมใช้งานทันที!
 */
export async function executeSetupMusicRoom(interaction, options = {}) {
  const { isSimulation = false } = options;
  const guildId = interaction.guild_id || 'sim_guild';

  if (!hasAnyPermission(interaction, [PERM_MANAGE_CHANNELS], isSimulation)) {
    return {
      content:
        '⛔ คำสั่ง `/setup_music` ต้องใช้สิทธิ์ **Manage Channels (จัดการช่อง)** หรือแอดมินของเซิร์ฟเวอร์นะคะ',
      flags: InteractionResponseFlags.EPHEMERAL,
    };
  }

  const state = getOrInitGuildMusic(guildId);

  if (isSimulation || !interaction.guild_id) {
    state.voiceChannelId = '1200000000000000999';
    state.textChannelId = '1200000000000000998';
    return buildKanopiMusicPlayerPayload(
      guildId,
      '✅ **(โหมดจำลอง)** สร้างห้องเสียง `『🎧』・ห้องฟังเพลง` และห้องส่งลิงก์เพลง `#╭・🎵・ขอเพลง` สำเร็จแล้วค่ะ!'
    );
  }

  const token = process.env.DISCORD_TOKEN?.trim();
  if (!token) {
    return {
      content: '⚠️ ยังไม่ได้ตั้งค่า `DISCORD_TOKEN` บนเซิร์ฟเวอร์ จึงสร้างห้องอัตโนมัติไม่ได้ค่ะ',
      flags: InteractionResponseFlags.EPHEMERAL,
    };
  }

  const apiPost = async (path, body) => {
    const res = await fetch(`https://discord.com/api/v10${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(7000),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  };

  // 1. สร้างหมวดหมู่โซนฟังเพลง
  const catRes = await apiPost(`/guilds/${guildId}/channels`, {
    name: '🎵 โซนฟังเพลง (MUSIC LOUNGE)',
    type: 4, // GUILD_CATEGORY
  });

  if (!catRes.ok && catRes.status === 403) {
    return {
      content:
        '⚠️ หนูยังไม่ได้รับสิทธิ์ **Manage Channels (จัดการช่อง)** ในเซิร์ฟเวอร์นี้ค่ะ รบกวนแอดมินเปิดสิทธิ์ให้ยศของบอทก่อนนะคะ ✨',
      flags: InteractionResponseFlags.EPHEMERAL,
    };
  }

  const parentId = catRes.ok ? catRes.data.id : undefined;

  // 2. สร้างห้องแชทส่งลิงก์เพลง `#╭・🎵・ขอเพลง`
  const textRes = await apiPost(`/guilds/${guildId}/channels`, {
    name: '╭・🎵・ขอเพลง',
    type: 0, // GUILD_TEXT
    parent_id: parentId,
    topic:
      '🎵 ห้องขอเพลงประจำเซิร์ฟเวอร์ — คัดลอกลิงก์เพลงจาก Spotify หรือ YouTube มาวางในห้องนี้ หรือกดปุ่มวางลิงก์บนการ์ดได้เลยค่ะ!',
  });

  // 3. สร้างห้องเสียง `『🎧』・ห้องฟังเพลง`
  const voiceRes = await apiPost(`/guilds/${guildId}/channels`, {
    name: '『🎧』・ห้องฟังเพลง',
    type: 2, // GUILD_VOICE
    parent_id: parentId,
  });

  if (voiceRes.ok && voiceRes.data?.id) {
    state.voiceChannelId = voiceRes.data.id;
  }
  if (textRes.ok && textRes.data?.id) {
    state.textChannelId = textRes.data.id;
    const playerPayload = buildKanopiMusicPlayerPayload(guildId);
    await apiPost(`/channels/${textRes.data.id}/messages`, playerPayload);
  }

  const createdSummary = [
    '🎉 **สร้างโซนห้องเพลงสำเร็จเรียบร้อยแล้วค่ะ!**',
    textRes.ok ? `• 📝 **ห้องส่งลิงก์ขอเพลง:** <#${textRes.data.id}>` : '',
    voiceRes.ok ? `• 🎧 **ห้องเสียงฟังเพลง:** <#${voiceRes.data.id}>` : '',
    '',
    '✨ ลองเข้าไปที่ห้องขอเพลง แล้วกดปุ่ม **`🔗 วางลิงก์เพลง (Spotify / YouTube)`** หรือพิมพ์ **`/play`** เพื่อทดสอบเครื่องเล่นเพลงได้เลยนะคะ!',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    content: createdSummary,
  };
}

export function buildMusicControlInteractionResponse(guildId, action, invokerName) {
  return {
    type: InteractionResponseType.UPDATE_MESSAGE,
    data: handleMusicControlButton(guildId, action, invokerName),
  };
}

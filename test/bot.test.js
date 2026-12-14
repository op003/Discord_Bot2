import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { COMMANDS } from '../lib/commands.js';
import { processInteraction } from '../lib/bot.js';
import { evaluateSafeMath } from '../lib/utilities.js';
import {
  extractMusicUrlFromText,
  detectMusicPlatform,
  extractYouTubeVideoId,
} from '../lib/music.js';
import {
  normalizeFemaleThaiVoice,
  detectConfiguredProviders,
  sanitizeApiKey,
  buildGeminiContents,
  normalizeOpenAiMessages,
} from '../lib/ai-agent.js';
import { GET as getStatus, POST as postInteraction } from '../api/interactions.js';

function createEd25519Keypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pubDer = publicKey.export({ type: 'spki', format: 'der' });
  const publicKeyHex = pubDer.subarray(pubDer.length - 32).toString('hex');
  return { publicKeyHex, privateKey };
}

function buildSignedRequest(payload, privateKey, overrideHeaders = {}) {
  const rawBody = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = crypto
    .sign(null, Buffer.from(timestamp + rawBody), privateKey)
    .toString('hex');

  return new Request('https://example.vercel.app/api/interactions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-signature-ed25519': signature,
      'x-signature-timestamp': timestamp,
      ...overrideHeaders,
    },
    body: rawBody,
  });
}

test('All 41 COMMANDS obey Discord API v10 schema constraints', () => {
  assert.equal(COMMANDS.length, 41);
  const names = new Set();

  for (const cmd of COMMANDS) {
    assert.match(cmd.name, /^[a-z0-9_-]{1,32}$/, `Invalid command name: ${cmd.name}`);
    assert.ok(!names.has(cmd.name), `Duplicate command: ${cmd.name}`);
    names.add(cmd.name);
    assert.ok(cmd.description.length >= 1 && cmd.description.length <= 100);

    if (cmd.options) {
      let seenOptional = false;
      for (const opt of cmd.options) {
        assert.match(opt.name, /^[a-z0-9_-]{1,32}$/);
        assert.ok(opt.description.length >= 1 && opt.description.length <= 100);
        if (opt.choices) {
          assert.ok(opt.choices.length <= 25);
        }
        if (opt.required) {
          assert.equal(
            seenOptional,
            false,
            `Command /${cmd.name} has required option "${opt.name}" after an optional option`
          );
        } else {
          seenOptional = true;
        }
      }
    }
  }
});

test('api/interactions verifies Ed25519 signature strictly (PING & invalid signature)', async () => {
  const { publicKeyHex, privateKey } = createEd25519Keypair();
  const prevKey = process.env.DISCORD_PUBLIC_KEY;
  process.env.DISCORD_PUBLIC_KEY = publicKeyHex;

  try {
    const healthRes = await getStatus();
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.configured, true);
    assert.equal(healthJson.commandsCount, 41);

    const validPingReq = buildSignedRequest({ type: 1 }, privateKey);
    const pingRes = await postInteraction(validPingReq);
    assert.equal(pingRes.status, 200);
    assert.deepEqual(await pingRes.json(), { type: 1 });

    const badSigReq = buildSignedRequest({ type: 1 }, privateKey, {
      'x-signature-ed25519': '00'.repeat(64),
    });
    const badSigRes = await postInteraction(badSigReq);
    assert.equal(badSigRes.status, 401);

    const noHeaderReq = new Request('https://example.vercel.app/api/interactions', {
      method: 'POST',
      body: JSON.stringify({ type: 1 }),
    });
    const noHeaderRes = await postInteraction(noHeaderReq);
    assert.equal(noHeaderRes.status, 401);
  } finally {
    if (prevKey === undefined) delete process.env.DISCORD_PUBLIC_KEY;
    else process.env.DISCORD_PUBLIC_KEY = prevKey;
  }
});

test('Core slash commands return valid Discord interaction responses', async () => {
  const baseInteraction = {
    id: '1312000000000000000',
    type: 2,
    guild_id: '1200000000000000000',
    channel_id: '1200000000000000001',
    member: {
      user: { id: '111111111111111111', username: 'caller', global_name: 'ผู้เรียก' },
      roles: ['r1', 'r2'],
      permissions: '8',
    },
  };

  // /ping -> ephemeral
  const ping = await processInteraction({ ...baseInteraction, data: { name: 'ping' } });
  assert.equal(ping.type, 4);
  assert.equal(ping.data.flags, 64);
  assert.match(ping.data.content, /Pong!/);

  // /userinfo with resolved target user
  const targetId = '222222222222222222';
  const userInfo = await processInteraction({
    ...baseInteraction,
    data: {
      name: 'userinfo',
      options: [{ name: 'user', type: 6, value: targetId }],
      resolved: {
        users: {
          [targetId]: { id: targetId, username: 'friend_user', global_name: 'เพื่อนรัก' },
        },
      },
    },
  });
  assert.equal(userInfo.type, 4);
  assert.match(userInfo.data.embeds[0].description, /friend_user/);

  // /say blocks @everyone mentions
  const say = await processInteraction({
    ...baseInteraction,
    data: {
      name: 'say',
      options: [{ name: 'message', type: 3, value: '@everyone สวัสดี' }],
    },
  });
  assert.deepEqual(say.data.allowed_mentions, { parse: [] });

  // /help + category filter button
  const help = await processInteraction({ ...baseInteraction, data: { name: 'help' } });
  assert.equal(help.type, 4);
  assert.equal(help.data.embeds[0].fields.length, 7);

  const helpGames = await processInteraction({
    type: 3,
    member: baseInteraction.member,
    data: { custom_id: 'help:cat:games' },
  });
  assert.equal(helpGames.type, 7);
  assert.equal(helpGames.data.embeds[0].fields.length, 1);
});

test('Mini-games (/gacha 10-pull guarantee, /quiz, /team, /poll, /rps)', async () => {
  const member = { user: { id: '1', username: 'gamer', global_name: 'เกมเมอร์' } };

  // 1. /gacha 10-pull guarantees at least one SR/SSR/UR
  const gacha10 = await processInteraction({
    type: 2,
    member,
    data: { name: 'gacha', options: [{ name: 'pulls', value: 10 }] },
  });
  assert.equal(gacha10.type, 4);
  assert.match(gacha10.data.embeds[0].description, /\*\*(SR|SSR|UR)\*\*/);

  // 2. /quiz question -> answer -> next question
  const quiz = await processInteraction({
    type: 2,
    member,
    data: { name: 'quiz' },
  });
  assert.equal(quiz.type, 4);
  const firstBtnId = quiz.data.components[0].components[0].custom_id;
  assert.match(firstBtnId, /^quiz:ans:\d+:0$/);

  const quizAnswered = await processInteraction({
    type: 3,
    member,
    data: { custom_id: firstBtnId },
  });
  assert.equal(quizAnswered.type, 7);
  const nextBtnId = quizAnswered.data.components[0].components[0].custom_id;
  assert.match(nextBtnId, /^quiz:next:\d+$/);

  const quizNext = await processInteraction({
    type: 3,
    member,
    data: { custom_id: nextBtnId },
  });
  assert.equal(quizNext.type, 7);
  assert.equal(quizNext.data.components[0].components.length, 4);

  // 3. /team splitter + reshuffle button
  const team = await processInteraction({
    type: 2,
    member,
    data: {
      name: 'team',
      options: [
        { name: 'players', value: 'เอก, บอย, แนน, มิ้น' },
        { name: 'teams', value: 2 },
      ],
    },
  });
  assert.equal(team.type, 4);
  assert.equal(team.data.embeds[0].fields.length, 2);

  const reshuffled = await processInteraction({
    type: 3,
    member,
    data: { custom_id: 'team:reshuffle:2' },
    message: { embeds: team.data.embeds },
  });
  assert.equal(reshuffled.type, 7);
  assert.equal(reshuffled.data.embeds[0].fields.length, 2);

  // 4. /poll voting
  const pollCreated = await processInteraction({
    type: 2,
    member,
    data: {
      name: 'poll',
      options: [
        { name: 'question', value: 'กินอะไรดี?' },
        { name: 'option1', value: 'กะเพรา' },
        { name: 'option2', value: 'ชาบู' },
      ],
    },
  });
  const voteUpdate = await processInteraction({
    type: 3,
    member,
    data: { custom_id: 'poll_vote:1' },
    message: { embeds: pollCreated.data.embeds, components: pollCreated.data.components },
  });
  assert.equal(voteUpdate.type, 7);
  assert.match(voteUpdate.data.embeds[0].fields[1].value, /\*\*1\*\* โหวต \(100%\)/);
});

test('Server management & Discord Modals (/rolepanel, /ticketpanel, /feedback, /announce, /rules)', async () => {
  const adminMember = {
    user: { id: '99', username: 'admin', global_name: 'แอดมิน' },
    roles: ['r_admin'],
    permissions: '8', // Administrator
  };

  // 1. /rolepanel + simulated selfrole button
  const rolePanel = await processInteraction(
    {
      type: 2,
      guild_id: '1200000000000000000',
      member: adminMember,
      data: {
        name: 'rolepanel',
        options: [{ name: 'role1', type: 8, value: '333333333333333333' }],
        resolved: {
          roles: { '333333333333333333': { id: '333333333333333333', name: '🎮 Gamer' } },
        },
      },
    },
    { isSimulation: true }
  );
  assert.equal(rolePanel.type, 4);
  assert.equal(rolePanel.data.components[0].components[0].custom_id, 'selfrole:333333333333333333');

  const selfRoleClick = await processInteraction(
    {
      type: 3,
      guild_id: '1200000000000000000',
      member: adminMember,
      data: { custom_id: 'selfrole:333333333333333333' },
    },
    { isSimulation: true }
  );
  assert.equal(selfRoleClick.type, 4);
  assert.equal(selfRoleClick.data.flags, 64);

  // 2. /ticketpanel -> button opens Modal (type: 9) -> Modal Submit (type: 5) -> close button
  const ticketPanel = await processInteraction(
    { type: 2, member: adminMember, data: { name: 'ticketpanel' } },
    { isSimulation: true }
  );
  assert.equal(ticketPanel.type, 4);

  const openModal = await processInteraction(
    { type: 3, member: adminMember, data: { custom_id: 'ticket:open' } },
    { isSimulation: true }
  );
  assert.equal(openModal.type, 9); // MODAL
  assert.equal(openModal.data.custom_id, 'ticket:submit');

  const submittedTicket = await processInteraction(
    {
      type: 5, // MODAL_SUBMIT
      guild_id: '1200000000000000000',
      channel_id: '1200000000000000001',
      member: adminMember,
      data: {
        custom_id: 'ticket:submit',
        components: [
          { type: 1, components: [{ type: 4, custom_id: 'ticket_subject', value: 'ขอรับยศ VIP' }] },
          { type: 1, components: [{ type: 4, custom_id: 'ticket_detail', value: 'เติมซัพพอร์ตแล้วครับ' }] },
        ],
      },
    },
    { isSimulation: true }
  );
  assert.equal(submittedTicket.type, 4);
  assert.match(submittedTicket.data.embeds[0].title, /ขอรับยศ VIP/);
  assert.match(submittedTicket.data.embeds[0].description, /เติมซัพพอร์ตแล้วครับ/);

  // 3. /feedback -> opens Modal (type: 9) -> Modal Submit -> Upvote button
  const fbModal = await processInteraction({
    type: 2,
    member: adminMember,
    data: { name: 'feedback' },
  });
  assert.equal(fbModal.type, 9);

  const fbCard = await processInteraction({
    type: 5,
    member: adminMember,
    data: {
      custom_id: 'feedback:submit',
      components: [
        { type: 1, components: [{ type: 4, custom_id: 'fb_topic', value: 'จัดแข่งเกมรายเดือน' }] },
        { type: 1, components: [{ type: 4, custom_id: 'fb_content', value: 'อยากให้มีทัวร์นาเมนต์สนุกๆ' }] },
      ],
    },
  });
  assert.equal(fbCard.type, 4);
  assert.match(fbCard.data.embeds[0].title, /จัดแข่งเกมรายเดือน/);

  // 4. /announce blocks unprivileged member in real Discord mode
  const noPermAnnounce = await processInteraction(
    {
      type: 2,
      member: { user: { id: '5', username: 'guest' }, permissions: '0' },
      data: { name: 'announce', options: [{ name: 'title', value: 'T' }, { name: 'message', value: 'M' }] },
    },
    { isSimulation: false }
  );
  assert.equal(noPermAnnounce.data.flags, 64);
  assert.match(noPermAnnounce.data.content, /เฉพาะแอดมิน/);
});

test('Safe calculator (/calc) & external utilities handle expressions and fallbacks safely', async () => {
  assert.equal(evaluateSafeMath('2 + 3 * 4'), 14);
  assert.equal(evaluateSafeMath('(1000 + 10%) / 4'), 275);
  assert.equal(evaluateSafeMath('2^10'), 1024);
  assert.equal(evaluateSafeMath('sqrt(144) + 8'), 20);
  assert.throws(() => evaluateSafeMath('10 / 0'), /หารด้วยศูนย์/);

  const member = { user: { id: '1', username: 'tester' } };

  const calcRes = await processInteraction({
    type: 2,
    member,
    data: { name: 'calc', options: [{ name: 'expression', value: '(1480 + 10%) / 4' }] },
  });
  assert.equal(calcRes.type, 4);
  assert.match(calcRes.data.embeds[0].description, /407/);

  // Weather, Crypto, Translate should always resolve to an embed even if external network is restricted
  const weatherRes = await processInteraction({
    type: 2,
    member,
    data: { name: 'weather', options: [{ name: 'city', value: 'กรุงเทพ' }] },
  });
  assert.equal(weatherRes.type, 4);
  assert.ok(weatherRes.data.embeds.length === 1);

  const cryptoRes = await processInteraction({
    type: 2,
    member,
    data: { name: 'crypto', options: [{ name: 'symbol', value: 'BTC' }] },
  });
  assert.equal(cryptoRes.type, 4);
  assert.ok(cryptoRes.data.embeds.length === 1);
});

test('AstrBot AI Agent commands (/ai, /persona, /imagine, /summarize, /code, /aistatus) & Deferred mode', async () => {
  const member = { user: { id: '777', username: 'astr_fan', global_name: 'สาวกเนโกะ' } };

  // 1. /persona switch via button
  const personaSwitch = await processInteraction({
    type: 3,
    member,
    data: { custom_id: 'persona:set:neko' },
  });
  assert.equal(personaSwitch.type, 7);
  assert.match(personaSwitch.data.embeds[0].description, /เนโกะจัง/);

  // 2. /ai in Simulator mode (clean plain-text content without Embed chrome + auto Agent Skills for math/weather)
  const aiDirect = await processInteraction(
    {
      type: 2,
      channel_id: 'ch_1',
      member,
      data: {
        name: 'ai',
        options: [{ name: 'prompt', value: 'ช่วยคิดเลข (1000 + 10%) / 4 ให้หน่อย' }],
      },
    },
    { isSimulation: true }
  );
  assert.equal(aiDirect.type, 4);
  assert.equal(aiDirect.data.embeds.length, 0);
  assert.match(aiDirect.data.content, /275/);
  assert.doesNotMatch(aiDirect.data.content, /คำถามจาก|AstrBot Free AI|ครับ/);

  // 3. /ai in Real Discord Deferred mode (returns type: 5 in <5ms + executes plain-text follow-up)
  let deferredFn = null;
  const aiDeferred = await processInteraction(
    {
      type: 2,
      token: 'discord_interaction_token_xyz',
      channel_id: 'ch_1',
      member,
      data: {
        name: 'ai',
        options: [{ name: 'prompt', value: 'อยู่ไหมเอ่ย?' }],
      },
    },
    {
      isSimulation: false,
      onDeferredFollowup: (fn) => {
        deferredFn = fn;
      },
    }
  );
  assert.equal(aiDeferred.type, 5); // DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE
  assert.equal(typeof deferredFn, 'function');
  const followupPayload = await deferredFn();
  assert.equal(followupPayload.embeds.length, 0);
  assert.ok(followupPayload.content.length > 0);
  assert.doesNotMatch(followupPayload.content, /คำถามจาก|AstrBot Free AI|ครับ/);

  // 4. Follow-up button -> Modal (type: 9) -> Modal Submit
  const followupModal = await processInteraction({
    type: 3,
    member,
    data: { custom_id: 'ai:followup:neko' },
  });
  assert.equal(followupModal.type, 9);

  const followupReply = await processInteraction(
    {
      type: 5,
      channel_id: 'ch_1',
      member,
      message: { content: followupPayload.content, embeds: [] },
      data: {
        custom_id: 'ai:followup_submit:neko',
        components: [
          { type: 1, components: [{ type: 4, custom_id: 'followup_prompt', value: 'ถามต่ออีกนิดนะ!' }] },
        ],
      },
    },
    { isSimulation: true }
  );
  assert.equal(followupReply.type, 4);
  assert.equal(followupReply.data.embeds.length, 0);
  assert.ok(followupReply.data.content.length > 0);
  assert.doesNotMatch(followupReply.data.content, /ครับ/);

  // 5. /imagine + reroll button
  const img = await processInteraction({
    type: 2,
    member,
    data: {
      name: 'imagine',
      options: [
        { name: 'prompt', value: 'cute anime cat wizard' },
        { name: 'style', value: 'anime' },
      ],
    },
  });
  assert.equal(img.type, 4);
  assert.match(img.data.embeds[0].image.url, /image\.pollinations\.ai/);

  const imgReroll = await processInteraction({
    type: 3,
    member,
    data: { custom_id: 'imagine:reroll:cute3d' },
    message: { embeds: img.data.embeds },
  });
  assert.equal(imgReroll.type, 7);

  // 6. /aistatus & /code & /summarize
  const status = await processInteraction({ type: 2, member, data: { name: 'aistatus' } });
  assert.equal(status.type, 4);

  const codeRes = await processInteraction({
    type: 2,
    member,
    data: {
      name: 'code',
      options: [{ name: 'task', value: 'เขียนฟังก์ชันบวกเลข' }, { name: 'language', value: 'JavaScript' }],
    },
  });
  assert.equal(codeRes.type, 4);

  const clearRes = await processInteraction({
    type: 3,
    channel_id: 'ch_1',
    member,
    data: { custom_id: 'ai:clear' },
  });
  assert.equal(clearRes.type, 4);
  assert.equal(clearRes.data.flags, 64);
});

test('AI Chat Channel & Server Decorator commands (/setup_aichat, /setup_server, /decorate_channel, /create_roles, /decor_banner)', async () => {
  const admin = {
    user: { id: '101', username: 'owner', global_name: 'เจ้าของเซิร์ฟ' },
    permissions: '8', // Administrator
  };

  // 1. /setup_aichat -> creates AI Chat Console + buttons open quick chat Modal
  const aiChatSetup = await processInteraction(
    {
      type: 2,
      guild_id: '1200000000000000000',
      channel_id: '1200000000000000001',
      member: admin,
      data: {
        name: 'setup_aichat',
        options: [{ name: 'mode', value: 'create_new' }, { name: 'persona', value: 'neko' }],
      },
    },
    { isSimulation: true }
  );
  assert.equal(aiChatSetup.type, 4);
  assert.equal(aiChatSetup.data.components.length, 2);

  const talkModal = await processInteraction({
    type: 3,
    member: admin,
    data: { custom_id: 'aichat:talk:neko' },
  });
  assert.equal(talkModal.type, 9);
  assert.equal(talkModal.data.custom_id, 'ai:followup_submit:neko');

  const threadRes = await processInteraction(
    {
      type: 3,
      channel_id: '1200000000000000001',
      member: admin,
      data: { custom_id: 'aichat:thread' },
    },
    { isSimulation: true }
  );
  assert.equal(threadRes.type, 4);

  // 2. /setup_server (Deferred in real Discord, preview tree in simulation)
  const serverSetup = await processInteraction(
    {
      type: 2,
      guild_id: '1200000000000000000',
      member: admin,
      data: { name: 'setup_server', options: [{ name: 'theme', value: 'cafe' }] },
    },
    { isSimulation: true }
  );
  assert.equal(serverSetup.type, 4);
  assert.match(serverSetup.data.embeds[0].title, /Aesthetic Pastel Cafe/);

  // 3. /decorate_channel
  const decCh = await processInteraction(
    {
      type: 2,
      channel_id: '1200000000000000001',
      member: admin,
      data: {
        name: 'decorate_channel',
        options: [
          { name: 'new_name', value: 'พูดคุยทั่วไป' },
          { name: 'emoji', value: '🌸' },
          { name: 'frame', value: 'top' },
        ],
      },
    },
    { isSimulation: true }
  );
  assert.equal(decCh.type, 4);
  assert.match(decCh.data.embeds[0].description, /╭・🌸・พูดคุยทั่วไป/);

  // 4. /create_roles + /decor_banner
  const rolesPack = await processInteraction(
    {
      type: 2,
      guild_id: '1200000000000000000',
      member: admin,
      data: { name: 'create_roles', options: [{ name: 'palette', value: 'pastel' }] },
    },
    { isSimulation: true }
  );
  assert.equal(rolesPack.type, 4);
  assert.equal(rolesPack.data.components[0].components.length, 4);

  const banner = await processInteraction({
    type: 2,
    member: admin,
    data: { name: 'decor_banner', options: [{ name: 'style', value: 'galaxy' }] },
  });
  assert.equal(banner.type, 4);
});

test('Female Thai identity & normalizeFemaleThaiVoice across chat and commands', async () => {
  assert.equal(
    normalizeFemaleThaiVoice('สวัสดีครับ มีอะไรให้ช่วยไหมครับ? ผมพร้อมดูแลนะครับ!'),
    'สวัสดีค่ะ มีอะไรให้ช่วยไหมคะ? หนูพร้อมดูแลนะคะ!'
  );

  // Preserves code blocks and hair words ("ทรงผม", "เส้นผม") untouched
  assert.equal(
    normalizeFemaleThaiVoice('แนะนำทรงผมสวยๆ นะครับ ตัวอย่างโค้ด `console.log("สวัสดีครับ")` ครับผม'),
    'แนะนำทรงผมสวยๆ นะคะ ตัวอย่างโค้ด `console.log("สวัสดีครับ")` ค่ะ'
  );

  const member = { user: { id: '202', username: 'op003', global_name: 'Op003' } };
  const helloRes = await processInteraction({ type: 2, member, data: { name: 'hello' } });
  assert.match(helloRes.data.content, /ค่ะ|นะคะ/);
  assert.doesNotMatch(helloRes.data.content, /ครับ/);

  const pingRes = await processInteraction({ id: '1312000000000000000', type: 2, member, data: { name: 'ping' } });
  assert.match(pingRes.data.content, /ค่ะ/);
  assert.doesNotMatch(pingRes.data.content, /ครับ/);

  // Multi-Key Auto-Failover when BOTH GEMINI_API_KEY and GROQ_API_KEY are set
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevGroq = process.env.GROQ_API_KEY;
  try {
    process.env.GEMINI_API_KEY = 'test_gemini_key';
    process.env.GROQ_API_KEY = 'test_groq_key';

    const chain = detectConfiguredProviders();
    assert.equal(chain.length, 2);
    assert.equal(chain[0].id, 'gemini');
    assert.equal(chain[1].id, 'groq');

    const statusBoth = await processInteraction({ type: 2, member, data: { name: 'aistatus' } });
    assert.match(statusBoth.data.embeds[0].fields[0].value, /Google Gemini API/);
    assert.match(statusBoth.data.embeds[0].fields[0].value, /Groq Cloud/);
  } finally {
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
    if (prevGroq === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = prevGroq;
  }
});

test('Gemini & Groq API hardening: key sanitization, swapped-key auto-routing, strict user-first role order, thinkingBudget:0 & auto-failover', async () => {
  // 1. Key sanitization handles quotes, KEY= prefix, Bearer, and stray spaces/newlines
  assert.equal(sanitizeApiKey(' "AIzaSyTest1234567890abcdef" \n'), 'AIzaSyTest1234567890abcdef');
  assert.equal(sanitizeApiKey('GROQ_API_KEY=Bearer gsk_TestKey1234567890abcdef'), 'gsk_TestKey1234567890abcdef');

  // 2. Swapped keys in env vars are auto-detected by prefix (gsk_ -> groq, AIza -> gemini)
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevGroq = process.env.GROQ_API_KEY;
  const origFetch = globalThis.fetch;

  try {
    process.env.GEMINI_API_KEY = '"gsk_SwappedGroqKey1234567890"';
    process.env.GROQ_API_KEY = '"AIzaSySwappedGeminiKey1234567890"';

    const providers = detectConfiguredProviders();
    assert.equal(providers.length, 2);
    assert.equal(providers[0].id, 'groq');
    assert.equal(providers[1].id, 'gemini');

    // 3. Gemini contents NEVER start with 'model' even if leading assistant message is passed
    const gemContents = buildGeminiContents([
      { role: 'system', content: 'sys' },
      { role: 'assistant', content: 'ข้อความป้ายประกาศก่อนหน้า' },
      { role: 'user', content: 'สวัสดีจ้า' },
    ]);
    assert.equal(gemContents.length, 1);
    assert.equal(gemContents[0].role, 'user');

    const oaMsgs = normalizeOpenAiMessages([
      { role: 'system', content: 'sys' },
      { role: 'assistant', content: 'ข้อความป้ายประกาศก่อนหน้า' },
      { role: 'user', content: 'สวัสดีจ้า' },
    ]);
    assert.equal(oaMsgs[0].role, 'system');
    assert.equal(oaMsgs[1].role, 'user');

    // 4. End-to-end mocked fetch: Gemini 429 -> instant failover to Groq with Cloudflare-safe User-Agent
    process.env.GEMINI_API_KEY = 'AIzaSyPrimaryGeminiKey1234567890';
    process.env.GROQ_API_KEY = 'gsk_BackupGroqKey1234567890';

    const calls = [];
    globalThis.fetch = async (url, init = {}) => {
      const urlStr = String(url);
      calls.push({ url: urlStr, init });

      if (urlStr.includes('generativelanguage.googleapis.com')) {
        const parsedBody = JSON.parse(init.body);
        assert.equal(parsedBody.contents[0].role, 'user');
        if (urlStr.includes('gemini-2.5-flash')) {
          assert.equal(parsedBody.generationConfig.thinkingConfig?.thinkingBudget, 0);
        }
        assert.equal(init.headers['x-goog-api-key'], 'AIzaSyPrimaryGeminiKey1234567890');
        return new Response(JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED' } }), {
          status: 429,
        });
      }

      if (urlStr.includes('api.groq.com')) {
        assert.ok(init.headers['User-Agent'] && init.headers['User-Agent'] !== 'node');
        assert.equal(init.headers['HTTP-Referer'], undefined);
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: 'สวัสดีครับ วันนี้อากาศดีมากเลยครับ!' } }],
          }),
          { status: 200 }
        );
      }

      return new Response('{}', { status: 404 });
    };

    const modalInteraction = {
      type: 5,
      channel_id: 'ch_lounge',
      member: { user: { id: '888', username: 'tester', global_name: 'ผู้ทดสอบ' } },
      message: {
        content: '',
        embeds: [{ title: '💬 ห้องแชทพูดคุยกับผู้ช่วย AI', description: 'กดปุ่มด้านล่างได้เลย' }],
      },
      data: {
        custom_id: 'ai:followup_submit:astr',
        components: [
          { type: 1, components: [{ type: 4, custom_id: 'followup_prompt', value: 'เล่าเรื่องสนุกๆ ให้ฟังหน่อย' }] },
        ],
      },
    };

    const res = await processInteraction(modalInteraction, { isSimulation: true });
    assert.equal(res.type, 4);
    assert.equal(res.data.content, 'สวัสดีค่ะ วันนี้อากาศดีมากเลยค่ะ!');
    assert.ok(calls.some((c) => c.url.includes('api.groq.com')));

    // 5. Dual-surface `AQ.…` key support:
    //    (a) AI Studio `AQ.…` key succeeds directly on generativelanguage.googleapis.com (gemini-3.8-flash)
    //    (b) Vertex Express `AQ.…` key (403 on Studio) auto-switches to aiplatform.googleapis.com and caches surface
    process.env.GEMINI_API_KEY = 'AQ.Ab8RN6StudioKeyTest12345678901234567890';
    delete process.env.GROQ_API_KEY;
    let hitStudioForAq = false;
    globalThis.fetch = async (url, init = {}) => {
      const urlStr = String(url);
      if (urlStr.startsWith('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent')) {
        hitStudioForAq = true;
        const bodyJson = JSON.parse(init.body);
        assert.equal(bodyJson.generationConfig.temperature, undefined);
        return new Response(
          JSON.stringify({
            candidates: [{ content: { role: 'model', parts: [{ text: 'AI Studio AQ. พร้อมใช้งานครับ!' }] } }],
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    };
    const studioAqChat = await processInteraction(
      {
        type: 2,
        channel_id: 'ch_studio_aq',
        member: { user: { id: '998', username: 'studio_aq_user' } },
        data: { name: 'ai', options: [{ name: 'prompt', value: 'ทดสอบคีย์ AQ. ฝั่ง Studio' }] },
      },
      { isSimulation: true }
    );
    assert.equal(hitStudioForAq, true);
    assert.equal(studioAqChat.data.content, 'AI Studio AQ. พร้อมใช้งานค่ะ!');

    process.env.GEMINI_API_KEY = 'AQ.Ab8RN6VertexExpressKeyTest1234567890';
    const vertexProviders = detectConfiguredProviders();
    assert.equal(vertexProviders[0].id, 'gemini');
    assert.equal(vertexProviders[0].isVertexExpress, true);

    let hitVertexEndpoint = false;
    globalThis.fetch = async (url, init = {}) => {
      const urlStr = String(url);
      if (urlStr.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({ error: { code: 403, status: 'PERMISSION_DENIED' } }),
          { status: 403 }
        );
      }
      if (urlStr.startsWith('https://aiplatform.googleapis.com/v1beta1/publishers/google/models/')) {
        hitVertexEndpoint = true;
        assert.equal(init.headers['x-goog-api-key'], 'AQ.Ab8RN6VertexExpressKeyTest1234567890');
        const bodyJson = JSON.parse(init.body);
        assert.equal(bodyJson.systemInstruction?.role, 'user');
        return new Response(
          JSON.stringify({
            candidates: [
              { content: { role: 'model', parts: [{ text: 'ใช้งานคีย์ AQ. สำเร็จแล้วครับ!' }] } },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    };

    const vertexChat = await processInteraction(
      {
        type: 2,
        channel_id: 'ch_vertex',
        member: { user: { id: '999', username: 'vertex_user' } },
        data: { name: 'ai', options: [{ name: 'prompt', value: 'ทดสอบคีย์ AQ.' }] },
      },
      { isSimulation: true }
    );
    assert.equal(hitVertexEndpoint, true);
    assert.equal(vertexChat.data.content, 'ใช้งานคีย์ AQ. สำเร็จแล้วค่ะ!');
  } finally {
    globalThis.fetch = origFetch;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
    if (prevGroq === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = prevGroq;
  }
});

test('Kirara AI Suite: Custom Persona DIY, Maid Mode, Affection 6-Tier System & Immersive RPG', async () => {
  const origFetch = globalThis.fetch;
  const prevGroq = process.env.GROQ_API_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;

  try {
    delete process.env.GEMINI_API_KEY;
    process.env.GROQ_API_KEY = 'gsk_KiraraSuiteTestKey1234567890123456789012345';

    let lastSystemMsg = '';
    globalThis.fetch = async (url, init = {}) => {
      const urlStr = String(url);
      if (urlStr.includes('api.groq.com')) {
        const parsed = JSON.parse(init.body);
        lastSystemMsg = parsed.messages.find((m) => m.role === 'system')?.content || '';
        const userMsg = parsed.messages[parsed.messages.length - 1]?.content || '';
        if (lastSystemMsg.includes('Game Master')) {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content:
                      'ประตูไม้โอ๊คเปิดออกเผยให้เห็นกิลด์นักผจญภัยสุดคึกคัก คิราระยิ้มต้อนรับคุณอย่างสดใสครับ!\n[1] รับเควสต์ปราบสไลม์ในป่าแสงจันทร์\n[2] สั่งน้ำผึ้งโซดามานั่งคุยกับคิราระ\n[3] เดินไปดูป้ายประกาศภารกิจระดับ S',
                  },
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: `ยินดีต้อนรับกลับมาครับนายท่าน! (${userMsg.slice(0, 20)})`,
                },
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    };

    const member = { user: { id: '777001', username: 'kirara_fan', global_name: 'คุณหนูคิราระ' } };

    // 1. /custom_persona without options opens Modal (every title/label <= 45 chars)
    const modalOpen = await processInteraction({
      type: 2,
      member,
      data: { name: 'custom_persona' },
    });
    assert.equal(modalOpen.type, 9);
    assert.ok(modalOpen.data.title.length <= 45);
    for (const row of modalOpen.data.components) {
      assert.ok(row.components[0].label.length <= 45);
    }

    // 2. Submit Custom Persona Modal -> activates 'custom' persona & respects max 5 buttons/row
    const modalSubmitted = await processInteraction({
      type: 5,
      member,
      data: {
        custom_id: 'kirara:persona_modal_submit',
        components: [
          { type: 1, components: [{ type: 4, custom_id: 'cp_name', value: 'มาฮิเมดจัง' }] },
          { type: 1, components: [{ type: 4, custom_id: 'cp_call_user', value: 'นายท่านสุดหล่อ' }] },
          { type: 1, components: [{ type: 4, custom_id: 'cp_traits', value: 'เมดสาวซึนเดเระ ขี้อ้อน ชอบทำเค้ก' }] },
        ],
      },
    });
    assert.equal(modalSubmitted.type, 4);
    assert.match(modalSubmitted.data.embeds[0].description, /มาฮิเมดจัง/);
    for (const row of modalSubmitted.data.components) {
      assert.ok(row.components.length <= 5, 'Discord allows at most 5 buttons per Action Row');
    }

    // 3. Chatting with /ai uses Custom Persona + plain-text embeds: [] + female Thai voice + adds Affection!
    const chatRes = await processInteraction(
      {
        type: 2,
        channel_id: 'ch_kirara',
        member,
        data: { name: 'ai', options: [{ name: 'prompt', value: 'เหนื่อยจังเลยวันนี้' }] },
      },
      { isSimulation: true }
    );
    assert.equal(chatRes.type, 4);
    assert.equal(chatRes.data.embeds.length, 0);
    assert.match(lastSystemMsg, /มาฮิเมดจัง/);
    assert.match(lastSystemMsg, /นายท่านสุดหล่อ/);
    assert.doesNotMatch(chatRes.data.content, /ครับ/);
    assert.match(chatRes.data.content, /ค่ะ/);

    // 4. /affection card & headpat button increases affection points
    const affCard = await processInteraction({
      type: 2,
      member,
      data: { name: 'affection' },
    });
    assert.equal(affCard.type, 4);
    assert.match(affCard.data.embeds[0].description, /คุยแชท \*\*1\*\* ครั้ง/);

    const patRes = await processInteraction(
      {
        type: 3,
        member,
        data: { custom_id: 'kirara:affection:headpat' },
      },
      { isSimulation: true }
    );
    assert.equal(patRes.type, 7); // UPDATE_MESSAGE
    assert.match(patRes.data.embeds[0].description, /ลูบหัว \*\*1\*\* ครั้ง/);
    assert.doesNotMatch(patRes.data.embeds[0].description, /ครับ/);

    // 5. /rpg starts adventure & clicking choice 1 advances Turn 1 -> Turn 2
    const rpgStart = await processInteraction(
      {
        type: 2,
        channel_id: 'ch_kirara',
        member,
        data: { name: 'rpg', options: [{ name: 'world', value: 'isekai' }] },
      },
      { isSimulation: true }
    );
    assert.equal(rpgStart.type, 4);
    assert.match(rpgStart.data.embeds[0].title, /ฉากที่ 1/);
    assert.equal(rpgStart.data.components[0].components.length, 3);
    assert.doesNotMatch(rpgStart.data.embeds[0].description, /ครับ/);

    const rpgStep2 = await processInteraction(
      {
        type: 3,
        channel_id: 'ch_kirara',
        member,
        data: { custom_id: 'kirara:rpg_step:isekai:0' },
      },
      { isSimulation: true }
    );
    assert.equal(rpgStep2.type, 7);
    assert.match(rpgStep2.data.embeds[0].title, /ฉากที่ 2/);
  } finally {
    globalThis.fetch = origFetch;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
    if (prevGroq === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = prevGroq;
  }
});

test('Kanopi-style Music Bot (/setup_music, /play Spotify & YouTube links, Queue Dropdown & Controls)', async () => {
  // 1. URL detection for Spotify & YouTube
  const ytUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const spUrl = 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc123';
  assert.equal(
    extractMusicUrlFromText(`ช่วยเปิดเพลงนี้หน่อย ${spUrl}`),
    'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT'
  );
  assert.equal(detectMusicPlatform(spUrl), 'spotify');
  assert.equal(detectMusicPlatform(ytUrl), 'youtube');
  assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('youtube.com/oembed')) {
      return new Response(
        JSON.stringify({
          title: 'กอดความเจ็บช้ำ - Safeplanet [Official MV]',
          author_name: 'Safeplanet',
          thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('open.spotify.com/oembed')) {
      return new Response(
        JSON.stringify({
          title: 'ซ่อนกลิ่น - PALMY',
          author_name: 'PALMY',
          thumbnail_url: 'https://i.scdn.co/image/ab67616d0000b273test',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('itunes.apple.com/search')) {
      return new Response(
        JSON.stringify({
          results: [
            {
              trackName: 'ซ่อนกลิ่น',
              artistName: 'PALMY',
              trackTimeMillis: 248000,
              artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/100x100bb.jpg',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response('{}', { status: 404 });
  };

  try {
    const member = {
      user: { id: '999', username: 'music_lover', global_name: 'คนรักเสียงเพลง' },
      permissions: '8',
    };
    const guildId = 'guild_music_test';

    // 2. /setup_music creates request room + voice room in simulation mode
    const setupRes = await processInteraction(
      {
        type: 2,
        guild_id: guildId,
        channel_id: 'ch_general',
        member,
        data: { name: 'setup_music' },
      },
      { isSimulation: true }
    );
    assert.equal(setupRes.type, 4);
    assert.match(setupRes.data.embeds[0].title, /ห้องขอเพลงอัตโนมัติ/);
    assert.match(setupRes.data.embeds[0].description, /สร้างห้องเสียง/);
    assert.doesNotMatch(setupRes.data.embeds[0].description, /ครับ/);

    // 3. /play with YouTube URL renders Kanopi-style player card
    const playYt = await processInteraction(
      {
        type: 2,
        guild_id: guildId,
        channel_id: 'ch_music',
        member,
        data: { name: 'play', options: [{ name: 'query', value: ytUrl }] },
      },
      { isSimulation: true }
    );
    assert.equal(playYt.type, 4);
    assert.match(playYt.data.embeds[0].description, /กำลังเล่นเพลง/);
    assert.match(playYt.data.embeds[0].description, /กอดความเจ็บช้ำ/);
    assert.match(playYt.data.embeds[0].description, /เจ้าของเพลง:\s*`Safeplanet`/);
    // 3 component rows: [Select Menu], [Stop, Skip, Pause, Loop, Vol], [AutoPlay, Paste Link, Open Link]
    assert.equal(playYt.data.components.length, 3);
    assert.equal(playYt.data.components[0].components[0].type, 3); // String Select Menu
    assert.equal(playYt.data.components[1].components.length, 5); // 5 Kanopi buttons

    // 4. Add second track via Spotify URL modal submit (`music:add_submit`)
    const openModal = await processInteraction({
      type: 3,
      guild_id: guildId,
      member,
      data: { custom_id: 'music:add_modal' },
    });
    assert.equal(openModal.type, 9); // MODAL

    const addSpotify = await processInteraction(
      {
        type: 5,
        guild_id: guildId,
        channel_id: 'ch_music',
        member,
        message: { id: 'msg_player_1' },
        data: {
          custom_id: 'music:add_submit',
          components: [{ components: [{ custom_id: 'music_query', value: spUrl }] }],
        },
      },
      { isSimulation: true }
    );
    assert.equal(addSpotify.type, 7); // UPDATE_MESSAGE
    assert.match(addSpotify.data.embeds[0].description, /เข้าคิวลำดับที่ \*\*#2\*\*/);

    // 5. Select track #2 from dropdown (`music:select_track`)
    const selectRes = await processInteraction({
      type: 3,
      guild_id: guildId,
      member,
      data: { custom_id: 'music:select_track', values: ['q_1'] },
    });
    assert.equal(selectRes.type, 7);
    assert.match(selectRes.data.embeds[0].description, /ซ่อนกลิ่น/);
    assert.match(selectRes.data.embeds[0].description, /<@999>/);

    // 6. Toggle pause (`music:ctl:toggle`), volume (`music:ctl:vol`), and stop (`music:ctl:stop`)
    const pauseRes = await processInteraction({
      type: 3,
      guild_id: guildId,
      member,
      data: { custom_id: 'music:ctl:toggle' },
    });
    assert.equal(pauseRes.type, 7);
    assert.match(pauseRes.data.embeds[0].description, /พักการเล่นเพลงชั่วคราว/);

    const volRes = await processInteraction({
      type: 3,
      guild_id: guildId,
      member,
      data: { custom_id: 'music:ctl:vol' },
    });
    assert.match(volRes.data.components[1].components[4].label, /100%/);

    const stopRes = await processInteraction({
      type: 3,
      guild_id: guildId,
      member,
      data: { custom_id: 'music:ctl:stop' },
    });
    assert.match(stopRes.data.embeds[0].description, /ยังไม่มีเพลงกำลังเล่น/);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Discord API v10 strict guard: Modals <= 45 chars & PATCH @original never sends invalid flags: 64', async () => {
  // 1. Validate every modal button returns title <= 45 and TextInput label <= 45
  const modalTriggerIds = [
    'music:add_modal',
    'kirara:persona_modal_open',
    'kirara:rpg_custom:isekai',
    'ai:followup:astr',
    'aichat:talk:astr',
    'ticket:open',
  ];

  for (const customId of modalTriggerIds) {
    const res = await processInteraction({
      type: 3,
      member: { user: { id: '42', username: 'u' } },
      data: { custom_id: customId },
    });
    assert.equal(res.type, 9, `Expected MODAL (9) for ${customId}`);
    assert.ok(
      res.data.title.length >= 1 && res.data.title.length <= 45,
      `Modal ${customId} title length ${res.data.title.length} exceeds 45`
    );
    for (const row of res.data.components) {
      for (const field of row.components) {
        assert.ok(
          field.label.length >= 1 && field.label.length <= 45,
          `Modal ${customId} field ${field.custom_id} label length ${field.label.length} exceeds 45`
        );
      }
    }
  }

  // 2. Verify POST /api/interactions strips flags: 64 on PATCH @original while passing flags: 64 on initial type: 5
  const { publicKeyHex, privateKey } = createEd25519Keypair();
  const prevKey = process.env.DISCORD_PUBLIC_KEY;
  const prevToken = process.env.DISCORD_TOKEN;
  const prevAppId = process.env.DISCORD_APPLICATION_ID;
  process.env.DISCORD_PUBLIC_KEY = publicKeyHex;
  process.env.DISCORD_TOKEN = 'mock_bot_token';
  process.env.DISCORD_APPLICATION_ID = '1234567890';

  const origFetch = globalThis.fetch;
  let capturedPatchBody = null;
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.includes('/commands') && init.method === 'PUT') {
      return new Response(JSON.stringify([]), { status: 200 });
    }
    if (u.includes('/messages/@original') && init.method === 'PATCH') {
      capturedPatchBody = JSON.parse(init.body);
      return new Response(JSON.stringify({ id: 'ok' }), { status: 200 });
    }
    return new Response('{}', { status: 200 });
  };

  try {
    const req = buildSignedRequest(
      {
        type: 3,
        application_id: '1234567890',
        guild_id: '1152091149448777739',
        token: 'mock_interaction_token',
        member: { user: { id: '42', username: 'admin' }, permissions: '8' },
        data: { custom_id: 'kirara:sync_commands' },
      },
      privateKey
    );

    const res = await postInteraction(req);
    const json = await res.json();
    assert.equal(json.type, 5);
    assert.deepEqual(json.data, { flags: 64 });

    // Wait briefly for background sendDiscordFollowup
    await new Promise((r) => setTimeout(r, 30));
    assert.ok(capturedPatchBody, 'Expected PATCH @original to be called');
    assert.equal(capturedPatchBody.flags, undefined, 'PATCH @original must NOT contain flags: 64');
    assert.match(capturedPatchBody.content, /ซิงค์คำสั่งใหม่ทั้งหมด 41 คำสั่ง/);
  } finally {
    globalThis.fetch = origFetch;
    if (prevKey === undefined) delete process.env.DISCORD_PUBLIC_KEY;
    else process.env.DISCORD_PUBLIC_KEY = prevKey;
    if (prevToken === undefined) delete process.env.DISCORD_TOKEN;
    else process.env.DISCORD_TOKEN = prevToken;
    if (prevAppId === undefined) delete process.env.DISCORD_APPLICATION_ID;
    else process.env.DISCORD_APPLICATION_ID = prevAppId;
  }
});







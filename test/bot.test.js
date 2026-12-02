import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { COMMANDS } from '../lib/commands.js';
import { processInteraction } from '../lib/bot.js';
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

test('COMMANDS schema obeys Discord API v10 constraints', () => {
  assert.ok(COMMANDS.length >= 12);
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
    // 1. GET health check
    const healthRes = await getStatus();
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.configured, true);

    // 2. Valid signed PING -> 200 PONG (type: 1)
    const validPingReq = buildSignedRequest({ type: 1 }, privateKey);
    const pingRes = await postInteraction(validPingReq);
    assert.equal(pingRes.status, 200);
    assert.deepEqual(await pingRes.json(), { type: 1 });

    // 3. Invalid signature -> MUST return 401 (required by Discord Endpoint Verification!)
    const badSigReq = buildSignedRequest({ type: 1 }, privateKey, {
      'x-signature-ed25519': '00'.repeat(64),
    });
    const badSigRes = await postInteraction(badSigReq);
    assert.equal(badSigRes.status, 401);

    // 4. Missing signature headers -> MUST return 401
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

test('Slash commands return valid Discord interaction responses', () => {
  const baseInteraction = {
    id: '1312000000000000000',
    type: 2,
    guild_id: '1200000000000000000',
    channel_id: '1200000000000000001',
    member: {
      user: { id: '111111111111111111', username: 'caller', global_name: 'ผู้เรียก' },
      roles: ['r1', 'r2'],
    },
  };

  // /ping -> ephemeral
  const ping = processInteraction({ ...baseInteraction, data: { name: 'ping' } });
  assert.equal(ping.type, 4);
  assert.equal(ping.data.flags, 64);
  assert.match(ping.data.content, /Pong!/);

  // /userinfo with resolved target user (fixes original target user bug)
  const targetId = '222222222222222222';
  const userInfo = processInteraction({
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
  assert.match(userInfo.data.embeds[0].description, /222222222222222222/);

  // /say blocks @everyone mentions
  const say = processInteraction({
    ...baseInteraction,
    data: {
      name: 'say',
      options: [{ name: 'message', type: 3, value: '@everyone สวัสดี' }],
    },
  });
  assert.deepEqual(say.data.allowed_mentions, { parse: [] });

  // /choose
  const choose = processInteraction({
    ...baseInteraction,
    data: {
      name: 'choose',
      options: [{ name: 'choices', type: 3, value: 'ชาบู, หมูกระทะ' }],
    },
  });
  assert.equal(choose.type, 4);
  assert.ok(choose.data.embeds[0].description.includes('คำตอบที่เลือกคือ'));
});

test('Interactive buttons update Poll, RPS, and Coinflip messages in-place', () => {
  // Create poll
  const pollCreated = processInteraction({
    type: 2,
    member: { user: { id: '1', username: 'alice' } },
    data: {
      name: 'poll',
      options: [
        { name: 'question', value: 'กินอะไรดี?' },
        { name: 'option1', value: 'กะเพรา' },
        { name: 'option2', value: 'ชาบู' },
        { name: 'option3', value: 'ซูชิ' },
      ],
    },
  });

  assert.equal(pollCreated.type, 4);
  assert.equal(pollCreated.data.components[0].components.length, 3);

  // Vote option 2 (index 1)
  const voteUpdate = processInteraction({
    type: 3,
    member: { user: { id: '2', username: 'bob', global_name: 'บ๊อบ' } },
    data: { custom_id: 'poll_vote:1' },
    message: {
      embeds: pollCreated.data.embeds,
      components: pollCreated.data.components,
    },
  });

  assert.equal(voteUpdate.type, 7); // UPDATE_MESSAGE
  assert.match(voteUpdate.data.embeds[0].fields[1].value, /\*\*1\*\* โหวต \(100%\)/);
  assert.match(voteUpdate.data.components[0].components[1].label, /\(1\)$/);

  // RPS button click
  const rpsUpdate = processInteraction({
    type: 3,
    member: { user: { id: '2', username: 'bob', global_name: 'บ๊อบ' } },
    data: { custom_id: 'rps:rock' },
  });
  assert.equal(rpsUpdate.type, 7);
  assert.match(rpsUpdate.data.embeds[0].title, /เป่ายิ้งฉุบ/);
});

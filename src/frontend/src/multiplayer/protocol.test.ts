import { describe, expect, it } from 'vitest';

import {
  ACTIVITY_EVENT_TTL_MS,
  ACTIVITY_FEED_LIMIT,
  type ActivityEvent,
  AD_CLAIM_ID_MAX_LENGTH,
  AD_REWARD_COOLDOWN_MS,
  APPEARANCE_JSON_MAX_BYTES,
  APPEARANCE_MAX_ENTRIES,
  APPEARANCE_VALUE_MAX_LENGTH,
  type AdReward,
  type AdRewardClaimed,
  type AdRewardState,
  type CustomizationState,
  type LeaderboardSnapshot,
  type LootboxOpened,
  type MemberState,
  MAX_MESSAGE_BYTES,
  LEADERBOARD_TOP_LIMIT,
  type MiniCubeId,
  type Placement,
  UpgradeState,
  activityEventMessage,
  adRewardClaimedMessage,
  adRewardState,
  claimAdRewardMessage,
  copyActivityEvent,
  copyAdReward,
  copyAdRewardState,
  copyAppearance,
  copyCustomizationState,
  copyLeaderboardSnapshot,
  customizationUpdateMessage,
  economyUpdateMessage,
  encodeClientMessage,
  encodeServerMessage,
  isValidClaimId,
  leaderboardUpdateMessage,
  lootboxOpenedMessage,
  memberAppearanceMessage,
  memberAppearanceOf,
  miniCubesRemovedMessage,
  parseActivityEvent,
  parseAdReward,
  parseAdRewardState,
  parseAppearance,
  parseClientMessage,
  parseLeaderboardSnapshot,
  parseLootboxOpened,
  parseServerMessage,
  pongMessage,
  purchaseUpgradeMessage,
  stateSyncMessage,
  upgradesUpdateMessage,
} from './protocol';

/**
 * Parity fixture set (AC-20): every frame literal in the `parseClientMessage` suites below
 * is copied verbatim from `src/backend/src/game/protocol.test.ts`, and the expectations are
 * the backend's. `build-log-T7.md` records the script that re-extracts both fixture sets
 * from the two test files and asserts that the decoded results are identical.
 */

/** The cube state of the fixture member `p1` (level 2, 5×5 board, two tiles removed). */
const P1_CUBE = {
  levelIndex: 2,
  gridSize: 5,
  styleId: 'emerald-crystal',
  removedIds: ['front:0:0', 'front:0:1'],
  yawSteps: 0,
  pitchSteps: 0,
};

const P1: MemberState = {
  playerId: 'p1',
  name: 'Player 1',
  position: { x: 38.197186342054884, y: 0 },
  levelIndex: 2,
  gridSize: 5,
  styleId: 'emerald-crystal',
  removedIds: ['front:0:0', 'front:0:1'],
  yawSteps: 0,
  pitchSteps: 0,
};

const P2: MemberState = {
  playerId: 'p2',
  name: 'Player 2',
  position: { x: 30.902172888029035, y: 22.45174281092734 },
  levelIndex: 0,
  gridSize: 3,
  styleId: 'obsidian-neon',
  removedIds: [],
  yawSteps: 0,
  pitchSteps: 0,
};

const PLACEMENT: Placement = {
  playerId: 'p1',
  name: 'Player 1',
  token: '0123456789abcdef0123456789abcdef',
  serverId: 1,
  maxUsers: 10,
  position: { x: 38.197186342054884, y: 0 },
  self: P1_CUBE,
  roster: [P1, P2],
  activity: [],
  identity: { kind: 'guest', playerId: 'p1' },
  economy: { coins: 1.25, clicks: 3, facesDestroyed: 2, cubesDestroyed: 1 },
};

/** The `welcome` frame as it travels on the wire (hand-written, not stringified). */
const WELCOME_TEXT =
  '{"type":"welcome","playerId":"p1","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":1,"maxUsers":10,"position":{"x":38.197186342054884,"y":0},"self":{"levelIndex":2,"gridSize":5,"styleId":"emerald-crystal","removedIds":["front:0:0","front:0:1"],"yawSteps":0,"pitchSteps":0},"roster":[{"playerId":"p1","name":"Player 1","position":{"x":38.197186342054884,"y":0},"levelIndex":2,"gridSize":5,"styleId":"emerald-crystal","removedIds":["front:0:0","front:0:1"],"yawSteps":0,"pitchSteps":0},{"playerId":"p2","name":"Player 2","position":{"x":30.902172888029035,"y":22.45174281092734},"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[],"yawSteps":0,"pitchSteps":0}],"identity":{"kind":"guest","playerId":"p1"},"economy":{"coins":1.25,"clicks":3,"facesDestroyed":2,"cubesDestroyed":1}}';

describe('MAX_MESSAGE_BYTES', () => {
  it('pins the 1024-byte frame cap mirrored from the backend', () => {
    expect(MAX_MESSAGE_BYTES).toBe(1024);
  });
});

describe('parseClientMessage — happy paths', () => {
  it('decodes join to exactly the empty payload', () => {
    expect(parseClientMessage('{"type":"join"}')).toEqual({
      ok: true,
      message: { type: 'join' },
    });
  });

  it('decodes rejoin with its token', () => {
    expect(
      parseClientMessage('{"type":"rejoin","token":"0123456789abcdef0123456789abcdef"}'),
    ).toEqual({
      ok: true,
      message: { type: 'rejoin', token: '0123456789abcdef0123456789abcdef' },
    });
  });

  it('decodes explode with its mini-cube id and level', () => {
    expect(parseClientMessage('{"type":"explode","id":"front:2:3","level":4}')).toEqual({
      ok: true,
      message: { type: 'explode', id: 'front:2:3', level: 4 },
    });
  });

  it('decodes cubeCompleted with its level', () => {
    expect(parseClientMessage('{"type":"cubeCompleted","level":0}')).toEqual({
      ok: true,
      message: { type: 'cubeCompleted', level: 0 },
    });
  });

  it('tolerates surrounding JSON whitespace', () => {
    expect(parseClientMessage('  {"type":"join"}\n')).toEqual({
      ok: true,
      message: { type: 'join' },
    });
  });

  it('ignores unknown extra fields instead of forwarding them', () => {
    expect(
      parseClientMessage(
        '{"type":"explode","id":"left:0:0","level":1,"playerId":"p9","nested":{"a":[1,2]}}',
      ),
    ).toEqual({
      ok: true,
      message: { type: 'explode', id: 'left:0:0', level: 1 },
    });
    expect(parseClientMessage('{"type":"join","token":"smuggled"}')).toEqual({
      ok: true,
      message: { type: 'join' },
    });
  });

  it('leaves semantic values to the server (a stale level still decodes)', () => {
    // AC-14/AC-15: the server answers `invalid_click`/`invalid_completion`; the codec only types.
    expect(parseClientMessage('{"type":"explode","id":"top:1:1","level":99}')).toEqual({
      ok: true,
      message: { type: 'explode', id: 'top:1:1', level: 99 },
    });
  });
});

describe('parseClientMessage — non-JSON and non-object frames', () => {
  const invalidFrames: readonly string[] = [
    '',
    '   ',
    'join',
    '{"type":"join"',
    "{'type':'join'}",
    'null',
    'true',
    '42',
    '"join"',
    '[]',
    '[{"type":"join"}]',
  ];

  it.each(invalidFrames)('rejects %j with bad_message', (text) => {
    expect(parseClientMessage(text)).toEqual({ ok: false, error: 'bad_message' });
  });
});

describe('parseClientMessage — unknown, missing or mistyped type', () => {
  const invalidFrames: readonly string[] = [
    '{}',
    '{"type":7}',
    '{"type":null}',
    '{"type":"JOIN"}',
    '{"type":"join "}',
    '{"type":"hello","serverTime":"2026-10-21T12:00:00.000Z"}',
    '{"type":"welcome"}',
    '{"type":"error","code":"bad_message"}',
  ];

  it.each(invalidFrames)('rejects %j with bad_message', (text) => {
    expect(parseClientMessage(text)).toEqual({ ok: false, error: 'bad_message' });
  });
});

describe('parseClientMessage — missing required fields', () => {
  it('rejects rejoin without a token', () => {
    expect(parseClientMessage('{"type":"rejoin"}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects explode without an id', () => {
    expect(parseClientMessage('{"type":"explode","level":0}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects explode without a level', () => {
    expect(parseClientMessage('{"type":"explode","id":"front:0:0"}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects cubeCompleted without a level', () => {
    expect(parseClientMessage('{"type":"cubeCompleted"}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });
});

describe('parseClientMessage — wrong field types', () => {
  const invalidFrames: readonly string[] = [
    '{"type":"rejoin","token":7}',
    '{"type":"rejoin","token":null}',
    '{"type":"rejoin","token":""}',
    '{"type":"rejoin","token":{"value":"0123456789abcdef"}}',
    '{"type":"explode","id":7,"level":0}',
    '{"type":"explode","id":"","level":0}',
    '{"type":"explode","id":null,"level":0}',
    '{"type":"explode","id":["front:0:0"],"level":0}',
    '{"type":"explode","id":"front:0:0","level":"0"}',
    '{"type":"explode","id":"front:0:0","level":null}',
    '{"type":"cubeCompleted","level":"0"}',
    '{"type":"cubeCompleted","level":false}',
  ];

  it.each(invalidFrames)('rejects %j with bad_message', (text) => {
    expect(parseClientMessage(text)).toEqual({ ok: false, error: 'bad_message' });
  });
});

describe('parseServerMessage — catalog happy paths', () => {
  it('decodes the retained hello envelope', () => {
    expect(
      parseServerMessage('{"type":"hello","serverTime":"2026-10-21T12:34:56.789Z"}'),
    ).toEqual({
      ok: true,
      message: { type: 'hello', serverTime: '2026-10-21T12:34:56.789Z' },
    });
  });

  it('decodes welcome to the exact placement payload', () => {
    expect(parseServerMessage(WELCOME_TEXT)).toEqual({
      ok: true,
      message: { type: 'welcome', ...PLACEMENT },
    });
  });

  it('decodes worldEntered to the same placement shape', () => {
    const text = WELCOME_TEXT.replace('"type":"welcome"', '"type":"worldEntered"');

    expect(parseServerMessage(text)).toEqual({
      ok: true,
      message: { type: 'worldEntered', ...PLACEMENT },
    });
  });

  it('drops unknown extra fields from a placement frame', () => {
    const text = WELCOME_TEXT.replace(
      '{"type":"welcome"',
      '{"type":"welcome","unexpected":{"nested":[1,2]}',
    );

    expect(parseServerMessage(text)).toStrictEqual({
      ok: true,
      message: { type: 'welcome', ...PLACEMENT },
    });
  });

  it('returns fresh copies for every nested array and object', () => {
    const first = parseServerMessage(WELCOME_TEXT);
    const second = parseServerMessage(WELCOME_TEXT);
    if (!first.ok || first.message.type !== 'welcome' || !second.ok || second.message.type !== 'welcome') {
      throw new Error('the pinned welcome frame must decode twice');
    }

    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(second.message.roster[0]).not.toBe(first.message.roster[0]);
    expect(second.message.self.removedIds).not.toBe(first.message.self.removedIds);
  });

  it('decodes memberJoined from the joining member', () => {
    expect(
      parseServerMessage(
        '{"type":"memberJoined","member":{"playerId":"p2","name":"Player 2","position":{"x":30.902172888029035,"y":22.45174281092734},"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[],"yawSteps":0,"pitchSteps":0}}',
      ),
    ).toEqual({ ok: true, message: { type: 'memberJoined', member: P2 } });
  });

  it('decodes both memberLeft reasons', () => {
    expect(parseServerMessage('{"type":"memberLeft","playerId":"p3","reason":"left"}')).toEqual({
      ok: true,
      message: { type: 'memberLeft', playerId: 'p3', reason: 'left' },
    });
    expect(parseServerMessage('{"type":"memberLeft","playerId":"p3","reason":"moved"}')).toEqual({
      ok: true,
      message: { type: 'memberLeft', playerId: 'p3', reason: 'moved' },
    });
  });

  it('decodes miniCubeRemoved', () => {
    expect(
      parseServerMessage('{"type":"miniCubeRemoved","playerId":"p1","id":"top:1:2"}'),
    ).toEqual({
      ok: true,
      message: { type: 'miniCubeRemoved', playerId: 'p1', id: 'top:1:2' },
    });
  });

  it('decodes miniCubesRemoved with a fresh copy of the ids', () => {
    const text =
      '{"type":"miniCubesRemoved","playerId":"p1","ids":["front:0:0","front:0:1"]}';
    const first = parseServerMessage(text);
    const second = parseServerMessage(text);

    expect(first).toStrictEqual({
      ok: true,
      message: { type: 'miniCubesRemoved', playerId: 'p1', ids: ['front:0:0', 'front:0:1'] },
    });
    if (
      !first.ok ||
      first.message.type !== 'miniCubesRemoved' ||
      !second.ok ||
      second.message.type !== 'miniCubesRemoved'
    ) {
      throw new Error('the pinned miniCubesRemoved frame must decode twice');
    }
    expect(second.message.ids).toEqual(['front:0:0', 'front:0:1']);
    expect(second.message.ids).not.toBe(first.message.ids);
  });

  it('decodes levelAdvanced with its fresh (empty) board', () => {
    expect(
      parseServerMessage(
        '{"type":"levelAdvanced","playerId":"p1","levelIndex":3,"gridSize":7,"styleId":"violet-nebula","position":{"x":38.197186342054884,"y":0},"removedIds":[]}',
      ),
    ).toEqual({
      ok: true,
      message: {
        type: 'levelAdvanced',
        playerId: 'p1',
        levelIndex: 3,
        gridSize: 7,
        styleId: 'violet-nebula',
        position: { x: 38.197186342054884, y: 0 },
        removedIds: [],
      },
    });
  });

  it('decodes stateSync with its authoritative removed set', () => {
    expect(
      parseServerMessage(
        '{"type":"stateSync","playerId":"p2","levelIndex":1,"gridSize":4,"styleId":"crimson-alloy","removedIds":["front:0:0","back:3:3"],"yawSteps":2,"pitchSteps":-1}',
      ),
    ).toEqual({
      ok: true,
      message: {
        type: 'stateSync',
        playerId: 'p2',
        levelIndex: 1,
        gridSize: 4,
        styleId: 'crimson-alloy',
        removedIds: ['front:0:0', 'back:3:3'],
        yawSteps: 2,
        pitchSteps: -1,
      },
    });
  });

  it('decodes error with and without a detail', () => {
    expect(parseServerMessage('{"type":"error","code":"not_joined"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'not_joined' },
    });
    expect(
      parseServerMessage('{"type":"error","code":"invalid_click","detail":"stale level 4"}'),
    ).toEqual({
      ok: true,
      message: { type: 'error', code: 'invalid_click', detail: 'stale level 4' },
    });
  });

  it('decodes economyUpdate with its four totals', () => {
    expect(
      parseServerMessage('{"type":"economyUpdate","coins":1.25,"clicks":3,"facesDestroyed":2,"cubesDestroyed":1}'),
    ).toEqual({
      ok: true,
      message: { type: 'economyUpdate', coins: 1.25, clicks: 3, facesDestroyed: 2, cubesDestroyed: 1 },
    });
  });
});

describe('parseServerMessage — non-JSON, non-object and unknown frames', () => {
  const invalidServerFrames: readonly string[] = [
    '',
    '   ',
    'join',
    '{"type":"join"',
    "{'type':'join'}",
    'null',
    'true',
    '42',
    '"join"',
    '[]',
    '[{"type":"join"}]',
    '{}',
    '{"type":7}',
    '{"type":null}',
    '{"type":"WELCOME"}',
    '{"type":"welcome "}',
    '{"type":"join"}',
    '{"type":"rejoin","token":"0123456789abcdef0123456789abcdef"}',
    '{"type":"explode","id":"front:0:0","level":0}',
    '{"type":"cubeCompleted","level":0}',
  ];

  it.each(invalidServerFrames)('rejects %j with bad_message', (text) => {
    expect(parseServerMessage(text)).toEqual({ ok: false, error: 'bad_message' });
  });
});

describe('parseServerMessage — missing required fields', () => {
  const invalidServerFrames: readonly string[] = [
    '{"type":"hello"}',
    '{"type":"welcome"}',
    '{"type":"welcome","playerId":"p1","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":1,"maxUsers":10,"position":{"x":0,"y":0},"self":{"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[]}}',
    '{"type":"worldEntered"}',
    '{"type":"memberJoined"}',
    '{"type":"memberLeft","playerId":"p3"}',
    '{"type":"memberLeft","reason":"left"}',
    '{"type":"miniCubeRemoved","playerId":"p1"}',
    '{"type":"miniCubeRemoved","id":"front:0:0"}',
    '{"type":"miniCubesRemoved","playerId":"p1"}',
    '{"type":"miniCubesRemoved","ids":["front:0:0"]}',
    '{"type":"levelAdvanced","playerId":"p1","levelIndex":1,"gridSize":3,"styleId":"obsidian-neon"}',
    '{"type":"stateSync","playerId":"p1","levelIndex":1,"gridSize":3}',
    '{"type":"error"}',
    '{"type":"economyUpdate"}',
    '{"type":"economyUpdate","coins":1}',
    '{"type":"economyUpdate","coins":1,"clicks":2}',
    '{"type":"economyUpdate","coins":1,"clicks":2,"facesDestroyed":3}',
  ];

  it.each(invalidServerFrames)('rejects %j with bad_message', (text) => {
    expect(parseServerMessage(text)).toEqual({ ok: false, error: 'bad_message' });
  });
});

describe('parseServerMessage — wrong field types and out-of-catalog values', () => {
  const invalidServerFrames: readonly string[] = [
    '{"type":"hello","serverTime":""}',
    '{"type":"hello","serverTime":7}',
    '{"type":"hello","serverTime":null}',
    '{"type":"welcome","playerId":"","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":1,"maxUsers":10,"position":{"x":0,"y":0},"self":{"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[]},"roster":[]}',
    '{"type":"welcome","playerId":"p1","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":"1","maxUsers":10,"position":{"x":0,"y":0},"self":{"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[]},"roster":[]}',
    '{"type":"welcome","playerId":"p1","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":1,"maxUsers":10,"position":{"x":"0","y":0},"self":{"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[]},"roster":[]}',
    '{"type":"welcome","playerId":"p1","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":1,"maxUsers":10,"position":{"x":0,"y":0},"self":{"levelIndex":0,"gridSize":3,"styleId":"","removedIds":[]},"roster":[]}',
    '{"type":"welcome","playerId":"p1","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":1,"maxUsers":10,"position":{"x":0,"y":0},"self":{"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon"},"roster":[]}',
    '{"type":"welcome","playerId":"p1","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":1,"maxUsers":10,"position":{"x":0,"y":0},"self":{"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[]},"roster":{}}',
    '{"type":"welcome","playerId":"p1","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":1,"maxUsers":10,"position":{"x":0,"y":0},"self":{"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[]},"roster":[{"playerId":"p2","name":7,"position":{"x":0,"y":0},"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[]}]}',
    '{"type":"memberJoined","member":{"playerId":"p2","name":"Player 2","position":{"x":0,"y":0},"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":7}}',
    '{"type":"memberJoined","member":null}',
    '{"type":"memberLeft","playerId":"p3","reason":"gone"}',
    '{"type":"memberLeft","playerId":"p3","reason":7}',
    '{"type":"miniCubeRemoved","playerId":"p1","id":""}',
    '{"type":"miniCubeRemoved","playerId":"p1","id":["front:0:0"]}',
    '{"type":"miniCubesRemoved","playerId":"","ids":["front:0:0"]}',
    '{"type":"miniCubesRemoved","playerId":"p1","ids":null}',
    '{"type":"miniCubesRemoved","playerId":"p1","ids":"front:0:0"}',
    '{"type":"miniCubesRemoved","playerId":"p1","ids":[]}',
    '{"type":"miniCubesRemoved","playerId":"p1","ids":["front:0:0",7]}',
    '{"type":"miniCubesRemoved","playerId":"p1","ids":[""]}',
    '{"type":"levelAdvanced","playerId":"p1","levelIndex":1,"gridSize":3,"styleId":"obsidian-neon","position":{"x":0,"y":0},"removedIds":["front:0:0"]}',
    '{"type":"levelAdvanced","playerId":"p1","levelIndex":1,"gridSize":3,"styleId":"obsidian-neon","position":{"x":0,"y":0},"removedIds":"none"}',
    '{"type":"levelAdvanced","playerId":"p1","levelIndex":1,"gridSize":3,"styleId":"obsidian-neon","position":{"x":0,"y":0}}',
    '{"type":"stateSync","playerId":"p1","levelIndex":1,"gridSize":3,"styleId":"obsidian-neon","removedIds":[7]}',
    '{"type":"stateSync","playerId":"","levelIndex":1,"gridSize":3,"styleId":"obsidian-neon","removedIds":[]}',
    '{"type":"error","code":"nope"}',
    '{"type":"error","code":"bad_message","detail":7}',
    '{"type":"economyUpdate","coins":"1","clicks":2,"facesDestroyed":3,"cubesDestroyed":4}',
    '{"type":"economyUpdate","coins":1,"clicks":null,"facesDestroyed":3,"cubesDestroyed":4}',
    '{"type":"economyUpdate","coins":1,"clicks":2,"facesDestroyed":true,"cubesDestroyed":4}',
    '{"type":"economyUpdate","coins":1,"clicks":2,"facesDestroyed":3,"cubesDestroyed":{}}',
    '{"type":"welcome","playerId":"p1","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":1,"maxUsers":10,"position":{"x":0,"y":0},"self":{"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[],"yawSteps":0,"pitchSteps":0},"roster":[],"identity":{"kind":"guest","playerId":"p1"},"economy":"bad"}',
    '{"type":"welcome","playerId":"p1","name":"Player 1","token":"0123456789abcdef0123456789abcdef","serverId":1,"maxUsers":10,"position":{"x":0,"y":0},"self":{"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[],"yawSteps":0,"pitchSteps":0},"roster":[],"identity":{"kind":"guest","playerId":"p1"},"economy":{"coins":1}}',
  ];

  it.each(invalidServerFrames)('rejects %j with bad_message', (text) => {
    expect(parseServerMessage(text)).toEqual({ ok: false, error: 'bad_message' });
  });
});

describe('encodeClientMessage', () => {
  it('encodes join as a one-frame JSON string', () => {
    expect(encodeClientMessage({ type: 'join' })).toBe('{"type":"join"}');
  });

  it('encodes an explode with its id and level', () => {
    expect(encodeClientMessage({ type: 'explode', id: 'front:0:0', level: 2 })).toBe(
      '{"type":"explode","id":"front:0:0","level":2}',
    );
  });

  it('round-trips a rejoin through the client decoder', () => {
    const encoded = encodeClientMessage({
      type: 'rejoin',
      token: '0123456789abcdef0123456789abcdef',
    });

    expect(encoded).toBe('{"type":"rejoin","token":"0123456789abcdef0123456789abcdef"}');
    expect(parseClientMessage(encoded)).toEqual({
      ok: true,
      message: { type: 'rejoin', token: '0123456789abcdef0123456789abcdef' },
    });
  });
});

describe('economyUpdateMessage', () => {
  it('builds economyUpdate from an EconomyState', () => {
    expect(
      economyUpdateMessage({ coins: 1.25, clicks: 3, facesDestroyed: 2, cubesDestroyed: 1 }),
    ).toStrictEqual({
      type: 'economyUpdate',
      coins: 1.25,
      clicks: 3,
      facesDestroyed: 2,
      cubesDestroyed: 1,
    });
  });

  it('builds economyUpdate from positional numbers', () => {
    expect(economyUpdateMessage(0.3, 4, 5, 6)).toStrictEqual({
      type: 'economyUpdate',
      coins: 0.3,
      clicks: 4,
      facesDestroyed: 5,
      cubesDestroyed: 6,
    });
  });

  it('encodes economyUpdate as one JSON frame', () => {
    expect(
      encodeServerMessage(economyUpdateMessage({ coins: 0, clicks: 0, facesDestroyed: 0, cubesDestroyed: 0 })),
    ).toBe('{"type":"economyUpdate","coins":0,"clicks":0,"facesDestroyed":0,"cubesDestroyed":0}');
  });
});

describe('parseClientMessage — purchaseUpgrade', () => {
  it('decodes purchaseUpgrade with a non-empty upgradeId', () => {
    expect(parseClientMessage('{"type":"purchaseUpgrade","upgradeId":"mini_cube_value"}')).toEqual({
      ok: true,
      message: { type: 'purchaseUpgrade', upgradeId: 'mini_cube_value' },
    });
  });

  it('rejects purchaseUpgrade without upgradeId', () => {
    expect(parseClientMessage('{"type":"purchaseUpgrade"}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects purchaseUpgrade with an empty upgradeId', () => {
    expect(parseClientMessage('{"type":"purchaseUpgrade","upgradeId":""}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects purchaseUpgrade with a non-string upgradeId', () => {
    expect(parseClientMessage('{"type":"purchaseUpgrade","upgradeId":7}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });
});

describe('parseServerMessage — upgradesUpdate', () => {
  it('decodes upgradesUpdate with integer levels', () => {
    expect(parseServerMessage('{"type":"upgradesUpdate","upgrades":{"mini_cube_value":2,"cube_value":1}}')).toEqual({
      ok: true,
      message: { type: 'upgradesUpdate', upgrades: { mini_cube_value: 2, cube_value: 1 } },
    });
  });

  it('decodes upgradesUpdate with an empty map', () => {
    expect(parseServerMessage('{"type":"upgradesUpdate","upgrades":{}}')).toEqual({
      ok: true,
      message: { type: 'upgradesUpdate', upgrades: {} },
    });
  });

  it('rejects upgradesUpdate without upgrades', () => {
    expect(parseServerMessage('{"type":"upgradesUpdate"}')).toEqual({ ok: false, error: 'bad_message' });
  });

  it('rejects upgradesUpdate with non-integer levels', () => {
    expect(parseServerMessage('{"type":"upgradesUpdate","upgrades":{"mini_cube_value":1.5}}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects upgradesUpdate with empty keys', () => {
    expect(parseServerMessage('{"type":"upgradesUpdate","upgrades":{"":1}}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects upgradesUpdate with non-object upgrades', () => {
    expect(parseServerMessage('{"type":"upgradesUpdate","upgrades":7}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });
});

describe('placement upgrades field', () => {
  it('parseServerMessage copies upgrades when present on welcome', () => {
    const text = WELCOME_TEXT.replace(
      '"economy":{"coins":1.25,"clicks":3,"facesDestroyed":2,"cubesDestroyed":1}',
      '"economy":{"coins":1.25,"clicks":3,"facesDestroyed":2,"cubesDestroyed":1},"upgrades":{"mini_cube_value":4}',
    );
    const result = parseServerMessage(text);
    expect(result).toEqual({
      ok: true,
      message: { type: 'welcome', ...PLACEMENT, upgrades: { mini_cube_value: 4 } },
    });
  });

  it('rejects welcome with non-integer upgrade levels', () => {
    const text = WELCOME_TEXT.replace(
      '"economy":{"coins":1.25,"clicks":3,"facesDestroyed":2,"cubesDestroyed":1}',
      '"economy":{"coins":1.25,"clicks":3,"facesDestroyed":2,"cubesDestroyed":1},"upgrades":{"mini_cube_value":1.5}',
    );
    expect(parseServerMessage(text)).toEqual({ ok: false, error: 'bad_message' });
  });

  it('omits upgrades when absent', () => {
    const result = parseServerMessage(WELCOME_TEXT);
    if (!result.ok || result.message.type !== 'welcome') throw new Error('bad');
    expect(result.message).not.toHaveProperty('upgrades');
  });
});

describe('upgradesUpdateMessage', () => {
  it('builds upgradesUpdate from an UpgradeState', () => {
    expect(upgradesUpdateMessage({ mini_cube_value: 2, cube_value: 1 })).toStrictEqual({
      type: 'upgradesUpdate',
      upgrades: { mini_cube_value: 2, cube_value: 1 },
    });
  });

  it('builds upgradesUpdate from an empty map', () => {
    expect(upgradesUpdateMessage({})).toStrictEqual({ type: 'upgradesUpdate', upgrades: {} });
  });

  it('copies its input defensively', () => {
    const source: UpgradeState = { mini_cube_value: 3 };
    const message = upgradesUpdateMessage(source);
    source.mini_cube_value = 99;
    expect(message).toStrictEqual({ type: 'upgradesUpdate', upgrades: { mini_cube_value: 3 } });
  });

  it('encodes upgradesUpdate as one JSON frame', () => {
    expect(encodeServerMessage(upgradesUpdateMessage({ speed_window: 2 }))).toBe(
      '{"type":"upgradesUpdate","upgrades":{"speed_window":2}}',
    );
  });
});

describe('purchaseUpgradeMessage', () => {
  it('builds purchaseUpgrade client message', () => {
    expect(purchaseUpgradeMessage('cube_value')).toStrictEqual({
      type: 'purchaseUpgrade',
      upgradeId: 'cube_value',
    });
  });

  it('encodes purchaseUpgrade as one JSON frame', () => {
    expect(encodeClientMessage(purchaseUpgradeMessage('speed_window'))).toBe(
      '{"type":"purchaseUpgrade","upgradeId":"speed_window"}',
    );
  });
});

describe('ErrorCode upgrades', () => {
  it('accepts the new upgrade error codes', () => {
    expect(parseServerMessage('{"type":"error","code":"insufficient_funds"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'insufficient_funds' },
    });
    expect(parseServerMessage('{"type":"error","code":"unknown_upgrade"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'unknown_upgrade' },
    });
    expect(parseServerMessage('{"type":"error","code":"max_level"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'max_level' },
    });
  });
});

describe('ErrorCode customization', () => {
  it('accepts the new customization error codes', () => {
    expect(parseServerMessage('{"type":"error","code":"no_lootbox"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'no_lootbox' },
    });
    expect(parseServerMessage('{"type":"error","code":"no_key"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'no_key' },
    });
    expect(parseServerMessage('{"type":"error","code":"unknown_part"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'unknown_part' },
    });
    expect(parseServerMessage('{"type":"error","code":"not_owned"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'not_owned' },
    });
  });
});

describe('parseClientMessage — openLootbox', () => {
  it('decodes openLootbox with no fields', () => {
    expect(parseClientMessage('{"type":"openLootbox"}')).toEqual({
      ok: true,
      message: { type: 'openLootbox' },
    });
  });

  it('drops unknown extra fields', () => {
    expect(parseClientMessage('{"type":"openLootbox","foo":1}')).toEqual({
      ok: true,
      message: { type: 'openLootbox' },
    });
  });
});

describe('parseClientMessage — equipPart', () => {
  it('decodes equipPart with a non-empty partId', () => {
    expect(parseClientMessage('{"type":"equipPart","partId":"nose-crimson"}')).toEqual({
      ok: true,
      message: { type: 'equipPart', partId: 'nose-crimson' },
    });
  });

  it('rejects equipPart without partId', () => {
    expect(parseClientMessage('{"type":"equipPart"}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects equipPart with an empty partId', () => {
    expect(parseClientMessage('{"type":"equipPart","partId":""}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects equipPart with a non-string partId', () => {
    expect(parseClientMessage('{"type":"equipPart","partId":7}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('drops unknown extra fields', () => {
    expect(parseClientMessage('{"type":"equipPart","partId":"body-gold","level":3}')).toEqual({
      ok: true,
      message: { type: 'equipPart', partId: 'body-gold' },
    });
  });
});

describe('parseClientMessage — unequipPart', () => {
  it('decodes unequipPart with a non-empty slotId', () => {
    expect(parseClientMessage('{"type":"unequipPart","slotId":"wing-left"}')).toEqual({
      ok: true,
      message: { type: 'unequipPart', slotId: 'wing-left' },
    });
  });

  it('accepts a legacy slot key as a non-empty string (the server resolves the slot)', () => {
    expect(parseClientMessage('{"type":"unequipPart","slotId":"wings"}')).toEqual({
      ok: true,
      message: { type: 'unequipPart', slotId: 'wings' },
    });
  });

  it('rejects unequipPart without slotId', () => {
    expect(parseClientMessage('{"type":"unequipPart"}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it.each([
    '{"type":"unequipPart","slotId":""}',
    '{"type":"unequipPart","slotId":7}',
    '{"type":"unequipPart","slotId":null}',
    '{"type":"unequipPart","slotId":["wing-left"]}',
  ])('rejects %j with bad_message', (text) => {
    expect(parseClientMessage(text)).toEqual({ ok: false, error: 'bad_message' });
  });

  it('drops unknown extra fields', () => {
    expect(parseClientMessage('{"type":"unequipPart","slotId":"hull","level":3}')).toEqual({
      ok: true,
      message: { type: 'unequipPart', slotId: 'hull' },
    });
  });
});

describe('parseClientMessage — legacy equip ids', () => {
  it.each([
    ['body-gold', '{"type":"equipPart","partId":"body-gold"}'],
    ['wings-silver', '{"type":"equipPart","partId":"wings-silver"}'],
    ['engine-blue', '{"type":"equipPart","partId":"engine-blue"}'],
  ])('accepts the legacy id %s as a non-empty string', (partId, text) => {
    expect(parseClientMessage(text)).toEqual({
      ok: true,
      message: { type: 'equipPart', partId },
    });
  });
});

describe('ErrorCode lootbox slots', () => {
  it('accepts the unknown_slot code used by unequipPart', () => {
    expect(parseServerMessage('{"type":"error","code":"unknown_slot"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'unknown_slot' },
    });
  });
});

describe('parseServerMessage — customizationUpdate', () => {
  it('decodes customizationUpdate with counts', () => {
    expect(
      parseServerMessage(
        '{"type":"customizationUpdate","lootboxes":2,"keys":1,"parts":{"nose-crimson":1},"appearance":{"nose":"nose-crimson"}}',
      ),
    ).toEqual({
      ok: true,
      message: {
        type: 'customizationUpdate',
        lootboxes: 2,
        keys: 1,
        parts: { 'nose-crimson': 1 },
        appearance: { nose: 'nose-crimson' },
      },
    });
  });

  it('decodes customizationUpdate with empty maps', () => {
    expect(
      parseServerMessage('{"type":"customizationUpdate","lootboxes":0,"keys":0,"parts":{},"appearance":{}}'),
    ).toEqual({
      ok: true,
      message: { type: 'customizationUpdate', lootboxes: 0, keys: 0, parts: {}, appearance: {} },
    });
  });

  it('rejects customizationUpdate with missing fields', () => {
    expect(parseServerMessage('{"type":"customizationUpdate"}')).toEqual({ ok: false, error: 'bad_message' });
    expect(parseServerMessage('{"type":"customizationUpdate","lootboxes":0}')).toEqual({ ok: false, error: 'bad_message' });
  });

  it('rejects customizationUpdate with negative lootboxes/keys', () => {
    expect(
      parseServerMessage('{"type":"customizationUpdate","lootboxes":-1,"keys":0,"parts":{},"appearance":{}}'),
    ).toEqual({ ok: false, error: 'bad_message' });
    expect(
      parseServerMessage('{"type":"customizationUpdate","lootboxes":0,"keys":-1,"parts":{},"appearance":{}}'),
    ).toEqual({ ok: false, error: 'bad_message' });
  });

  it('rejects customizationUpdate with non-integer lootboxes/keys', () => {
    expect(
      parseServerMessage('{"type":"customizationUpdate","lootboxes":1.5,"keys":0,"parts":{},"appearance":{}}'),
    ).toEqual({ ok: false, error: 'bad_message' });
  });

  it('rejects customizationUpdate with non-positive parts counts', () => {
    expect(
      parseServerMessage('{"type":"customizationUpdate","lootboxes":0,"keys":0,"parts":{"a":0},"appearance":{}}'),
    ).toEqual({ ok: false, error: 'bad_message' });
    expect(
      parseServerMessage('{"type":"customizationUpdate","lootboxes":0,"keys":0,"parts":{"a":-1},"appearance":{}}'),
    ).toEqual({ ok: false, error: 'bad_message' });
  });

  it('rejects customizationUpdate with empty appearance keys/values', () => {
    expect(
      parseServerMessage('{"type":"customizationUpdate","lootboxes":0,"keys":0,"parts":{},"appearance":{"": "x"}}'),
    ).toEqual({ ok: false, error: 'bad_message' });
    expect(
      parseServerMessage('{"type":"customizationUpdate","lootboxes":0,"keys":0,"parts":{},"appearance":{"k": ""}}'),
    ).toEqual({ ok: false, error: 'bad_message' });
  });

  it('rejects customizationUpdate with empty parts keys', () => {
    expect(
      parseServerMessage('{"type":"customizationUpdate","lootboxes":0,"keys":0,"parts":{"":1},"appearance":{}}'),
    ).toEqual({ ok: false, error: 'bad_message' });
  });
});

describe('placement customization field', () => {
  it('parseServerMessage copies customization when present on welcome', () => {
    const text = WELCOME_TEXT.replace(
      '"economy":{"coins":1.25,"clicks":3,"facesDestroyed":2,"cubesDestroyed":1}',
      '"economy":{"coins":1.25,"clicks":3,"facesDestroyed":2,"cubesDestroyed":1},"customization":{"lootboxes":2,"keys":1,"parts":{"nose-crimson":1},"appearance":{"nose":"nose-crimson"}}',
    );
    const result = parseServerMessage(text);
    expect(result).toEqual({
      ok: true,
      message: {
        type: 'welcome',
        ...PLACEMENT,
        customization: { lootboxes: 2, keys: 1, parts: { 'nose-crimson': 1 }, appearance: { nose: 'nose-crimson' } },
      },
    });
  });

  it('rejects welcome with invalid customization', () => {
    const text = WELCOME_TEXT.replace(
      '"economy":{"coins":1.25,"clicks":3,"facesDestroyed":2,"cubesDestroyed":1}',
      '"economy":{"coins":1.25,"clicks":3,"facesDestroyed":2,"cubesDestroyed":1},"customization":{"lootboxes":-1,"keys":0,"parts":{},"appearance":{}}',
    );
    expect(parseServerMessage(text)).toEqual({ ok: false, error: 'bad_message' });
  });

  it('omits customization when absent', () => {
    const result = parseServerMessage(WELCOME_TEXT);
    if (!result.ok || result.message.type !== 'welcome') throw new Error('bad');
    expect(result.message).not.toHaveProperty('customization');
  });
});

describe('customizationUpdateMessage', () => {
  it('builds customizationUpdate from a CustomizationState', () => {
    const state: CustomizationState = {
      lootboxes: 2,
      keys: 1,
      parts: { 'nose-crimson': 1 },
      appearance: { nose: 'nose-crimson' },
    };
    expect(customizationUpdateMessage(state)).toStrictEqual({
      type: 'customizationUpdate',
      lootboxes: 2,
      keys: 1,
      parts: { 'nose-crimson': 1 },
      appearance: { nose: 'nose-crimson' },
    });
  });

  it('builds from an empty state', () => {
    expect(customizationUpdateMessage({ lootboxes: 0, keys: 0, parts: {}, appearance: {} })).toStrictEqual({
      type: 'customizationUpdate',
      lootboxes: 0,
      keys: 0,
      parts: {},
      appearance: {},
    });
  });

  it('copies its input defensively', () => {
    const state: CustomizationState = { lootboxes: 1, keys: 1, parts: { a: 1 }, appearance: { nose: 'a' } };
    const message = customizationUpdateMessage(state);
    state.parts.a = 99;
    state.appearance.nose = 'b';
    state.lootboxes = 5;
    expect(message).toStrictEqual({
      type: 'customizationUpdate',
      lootboxes: 1,
      keys: 1,
      parts: { a: 1 },
      appearance: { nose: 'a' },
    });
  });

  it('encodes as one JSON frame', () => {
    expect(
      encodeServerMessage(customizationUpdateMessage({ lootboxes: 0, keys: 0, parts: {}, appearance: {} })),
    ).toBe('{"type":"customizationUpdate","lootboxes":0,"keys":0,"parts":{},"appearance":{}}');
  });
});

describe('copyCustomizationState', () => {
  it('returns an equal deep copy', () => {
    const state: CustomizationState = { lootboxes: 3, keys: 2, parts: { x: 2 }, appearance: { body: 'y' } };
    const copy = copyCustomizationState(state);
    expect(copy).toStrictEqual(state);
    expect(copy).not.toBe(state);
    expect(copy.parts).not.toBe(state.parts);
    expect(copy.appearance).not.toBe(state.appearance);
  });

  it('does not alias nested maps', () => {
    const state: CustomizationState = { lootboxes: 1, keys: 1, parts: { a: 1 }, appearance: { nose: 'a' } };
    const copy = copyCustomizationState(state);
    copy.parts.a = 5;
    copy.appearance.nose = 'z';
    expect(state.parts).toStrictEqual({ a: 1 });
    expect(state.appearance).toStrictEqual({ nose: 'a' });
  });
});

/** One valid AC-24 payload reused by the parser, the message decoder and the builder suites. */
const LOOTBOX_OPENED: LootboxOpened = {
  partId: 'wing-left-silver',
  slot: 'wing-left',
  rarity: 'rare',
  duplicate: false,
  lootboxes: 2,
  keys: 1,
  parts: { 'wing-left-silver': 2, 'hull-default': 1 },
  appearance: { 'wing-left': 'wing-left-silver', hull: 'hull-default' },
};

describe('parseLootboxOpened — valid payloads', () => {
  it('decodes the full payload to the pinned shape', () => {
    expect(parseLootboxOpened(LOOTBOX_OPENED)).toStrictEqual(LOOTBOX_OPENED);
  });

  it('accepts an epic rarity, a duplicate grant and empty maps', () => {
    expect(
      parseLootboxOpened({
        partId: 'hull-gold',
        slot: 'hull',
        rarity: 'epic',
        duplicate: true,
        lootboxes: 0,
        keys: 0,
        parts: {},
        appearance: {},
      }),
    ).toStrictEqual({
      partId: 'hull-gold',
      slot: 'hull',
      rarity: 'epic',
      duplicate: true,
      lootboxes: 0,
      keys: 0,
      parts: {},
      appearance: {},
    });
  });

  it('accepts legacy ids and legacy appearance keys as non-empty strings', () => {
    expect(
      parseLootboxOpened({
        partId: 'wings-silver',
        slot: 'wing-left',
        rarity: 'rare',
        duplicate: false,
        lootboxes: 1,
        keys: 0,
        parts: { 'wings-silver': 1 },
        appearance: { wings: 'wings-silver' },
      }),
    ).toStrictEqual({
      partId: 'wings-silver',
      slot: 'wing-left',
      rarity: 'rare',
      duplicate: false,
      lootboxes: 1,
      keys: 0,
      parts: { 'wings-silver': 1 },
      appearance: { wings: 'wings-silver' },
    });
  });

  it('drops unknown extra fields and the message type discriminator', () => {
    expect(
      parseLootboxOpened({
        ...LOOTBOX_OPENED,
        type: 'lootboxOpened',
        playerId: 'p9',
        nested: { a: [1, 2] },
      }),
    ).toStrictEqual(LOOTBOX_OPENED);
  });

  it('copies both maps so later mutations cannot leak in', () => {
    const parts = { 'wing-left-silver': 2 };
    const appearance = { 'wing-left': 'wing-left-silver' };
    const parsed = parseLootboxOpened({ ...LOOTBOX_OPENED, parts, appearance });

    expect(parsed).toStrictEqual({
      ...LOOTBOX_OPENED,
      parts: { 'wing-left-silver': 2 },
      appearance: { 'wing-left': 'wing-left-silver' },
    });
    parts['wing-left-silver'] = 99;
    appearance['wing-left'] = 'wing-left-gold';
    expect(parsed).toStrictEqual({
      ...LOOTBOX_OPENED,
      parts: { 'wing-left-silver': 2 },
      appearance: { 'wing-left': 'wing-left-silver' },
    });
    expect(parsed?.parts).not.toBe(parts);
    expect(parsed?.appearance).not.toBe(appearance);
  });
});

describe('parseLootboxOpened — invalid payloads', () => {
  const base = (): Record<string, unknown> => ({
    partId: 'wing-left-silver',
    slot: 'wing-left',
    rarity: 'rare',
    duplicate: false,
    lootboxes: 2,
    keys: 1,
    parts: { 'wing-left-silver': 2 },
    appearance: { 'wing-left': 'wing-left-silver' },
  });
  const without = (key: string): Record<string, unknown> => {
    const payload = base();
    delete payload[key];
    return payload;
  };

  it.each<[string, unknown]>([
    ['a null payload', null],
    ['an array payload', []],
    ['a string payload', 'lootboxOpened'],
    ['a missing partId', without('partId')],
    ['an empty partId', { ...base(), partId: '' }],
    ['a non-string partId', { ...base(), partId: 7 }],
    ['a null partId', { ...base(), partId: null }],
    ['a missing slot', without('slot')],
    ['an empty slot', { ...base(), slot: '' }],
    ['a non-string slot', { ...base(), slot: false }],
    ['a missing rarity', without('rarity')],
    ['a standard rarity', { ...base(), rarity: 'standard' }],
    ['an unknown rarity', { ...base(), rarity: 'legendary' }],
    ['a non-string rarity', { ...base(), rarity: 3 }],
    ['a missing duplicate flag', without('duplicate')],
    ['a numeric duplicate flag', { ...base(), duplicate: 0 }],
    ['a string duplicate flag', { ...base(), duplicate: 'true' }],
    ['a null duplicate flag', { ...base(), duplicate: null }],
    ['missing lootboxes', without('lootboxes')],
    ['negative lootboxes', { ...base(), lootboxes: -1 }],
    ['float lootboxes', { ...base(), lootboxes: 1.5 }],
    ['string lootboxes', { ...base(), lootboxes: '2' }],
    ['missing keys', without('keys')],
    ['negative keys', { ...base(), keys: -1 }],
    ['float keys', { ...base(), keys: 0.5 }],
    ['null keys', { ...base(), keys: null }],
    ['missing parts', without('parts')],
    ['null parts', { ...base(), parts: null }],
    ['array parts', { ...base(), parts: [] }],
    ['string parts', { ...base(), parts: '{"a":1}' }],
    ['an empty parts key', { ...base(), parts: { '': 1 } }],
    ['a zero part count', { ...base(), parts: { 'wing-left-silver': 0 } }],
    ['a negative part count', { ...base(), parts: { 'wing-left-silver': -2 } }],
    ['a float part count', { ...base(), parts: { 'wing-left-silver': 1.5 } }],
    ['a string part count', { ...base(), parts: { 'wing-left-silver': '2' } }],
    ['a boolean part count', { ...base(), parts: { 'wing-left-silver': true } }],
    ['missing appearance', without('appearance')],
    ['null appearance', { ...base(), appearance: null }],
    ['array appearance', { ...base(), appearance: [] }],
    ['an empty appearance key', { ...base(), appearance: { '': 'wing-left-silver' } }],
    ['an empty appearance value', { ...base(), appearance: { 'wing-left': '' } }],
    ['a non-string appearance value', { ...base(), appearance: { 'wing-left': 7 } }],
    ['a null appearance value', { ...base(), appearance: { 'wing-left': null } }],
  ])('rejects %s', (_label, payload) => {
    expect(parseLootboxOpened(payload)).toBeNull();
  });
});

describe('parseServerMessage — lootboxOpened', () => {
  it('decodes the opener-only grant with both maps', () => {
    expect(
      parseServerMessage(
        '{"type":"lootboxOpened","partId":"wing-left-silver","slot":"wing-left","rarity":"rare","duplicate":false,"lootboxes":2,"keys":1,"parts":{"wing-left-silver":2,"hull-default":1},"appearance":{"wing-left":"wing-left-silver","hull":"hull-default"}}',
      ),
    ).toStrictEqual({ ok: true, message: { type: 'lootboxOpened', ...LOOTBOX_OPENED } });
  });

  it('rejects a lootboxOpened frame that fails the payload codec', () => {
    expect(
      parseServerMessage(
        '{"type":"lootboxOpened","partId":"wing-left-silver","slot":"wing-left","rarity":"standard","duplicate":false,"lootboxes":2,"keys":1,"parts":{},"appearance":{}}',
      ),
    ).toEqual({ ok: false, error: 'bad_message' });
    expect(parseServerMessage('{"type":"lootboxOpened"}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });
});

describe('lootboxOpenedMessage', () => {
  it('builds the opener-only grant with copies of both maps', () => {
    const parts = { 'wing-left-silver': 2, 'hull-default': 1 };
    const appearance = { 'wing-left': 'wing-left-silver', hull: 'hull-default' };
    const message = lootboxOpenedMessage({ ...LOOTBOX_OPENED, parts, appearance });

    expect(message).toStrictEqual({
      type: 'lootboxOpened',
      partId: 'wing-left-silver',
      slot: 'wing-left',
      rarity: 'rare',
      duplicate: false,
      lootboxes: 2,
      keys: 1,
      parts: { 'wing-left-silver': 2, 'hull-default': 1 },
      appearance: { 'wing-left': 'wing-left-silver', hull: 'hull-default' },
    });
    parts['wing-left-silver'] = 99;
    appearance['wing-left'] = 'wing-left-gold';
    expect(message).toStrictEqual({
      type: 'lootboxOpened',
      partId: 'wing-left-silver',
      slot: 'wing-left',
      rarity: 'rare',
      duplicate: false,
      lootboxes: 2,
      keys: 1,
      parts: { 'wing-left-silver': 2, 'hull-default': 1 },
      appearance: { 'wing-left': 'wing-left-silver', hull: 'hull-default' },
    });
  });

  it('rejects a payload that fails the AC-24 codec instead of encoding it', () => {
    expect(() =>
      lootboxOpenedMessage({
        ...LOOTBOX_OPENED,
        rarity: 'standard',
      } as unknown as LootboxOpened),
    ).toThrow(new TypeError('invalid lootboxOpened payload'));
    expect(() => lootboxOpenedMessage({ ...LOOTBOX_OPENED, keys: -1 })).toThrow(
      new TypeError('invalid lootboxOpened payload'),
    );
  });

  it('encodes as one JSON frame', () => {
    expect(encodeServerMessage(lootboxOpenedMessage(LOOTBOX_OPENED))).toBe(
      '{"type":"lootboxOpened","partId":"wing-left-silver","slot":"wing-left","rarity":"rare","duplicate":false,"lootboxes":2,"keys":1,"parts":{"wing-left-silver":2,"hull-default":1},"appearance":{"wing-left":"wing-left-silver","hull":"hull-default"}}',
    );
  });
});

describe('miniCubesRemovedMessage', () => {
  it('builds the batch with a copy of the ids', () => {
    const ids: MiniCubeId[] = ['front:0:0', 'front:0:1'];
    const message = miniCubesRemovedMessage('p1', ids);

    expect(message).toStrictEqual({
      type: 'miniCubesRemoved',
      playerId: 'p1',
      ids: ['front:0:0', 'front:0:1'],
    });

    ids.push('top:0:0');
    expect(message).toStrictEqual({
      type: 'miniCubesRemoved',
      playerId: 'p1',
      ids: ['front:0:0', 'front:0:1'],
    });
  });

  it.each([
    ['a missing playerId', undefined, ['front:0:0']],
    ['an empty playerId', '', ['front:0:0']],
    ['a non-string playerId', 7, ['front:0:0']],
    ['missing ids', 'p1', undefined],
    ['null ids', 'p1', null],
    ['non-array ids', 'p1', 'front:0:0'],
    ['empty ids', 'p1', []],
    ['a non-string id', 'p1', ['front:0:0', 7]],
    ['an empty id', 'p1', ['']],
  ])('rejects %s', (_label, playerId, ids) => {
    expect(() =>
      miniCubesRemovedMessage(playerId as string, ids as unknown as MiniCubeId[]),
    ).toThrow(new TypeError('invalid miniCubesRemoved payload'));
  });

  it('encodes as one JSON frame', () => {
    expect(encodeServerMessage(miniCubesRemovedMessage('p1', ['front:0:0', 'front:0:1']))).toBe(
      '{"type":"miniCubesRemoved","playerId":"p1","ids":["front:0:0","front:0:1"]}',
    );
  });
});

describe('diagnostic ping/pong (AC-23)', () => {
  // Fixture set copied verbatim from `src/backend/src/game/protocol.test.ts`; both codecs
  // accept and reject exactly the same frames, and the pong echo is byte-identical.
  it('decodes a ping with a finite numeric t and drops unknown extra fields', () => {
    expect(parseClientMessage('{"type":"ping","t":123}')).toEqual({
      ok: true,
      message: { type: 'ping', t: 123 },
    });
    expect(parseClientMessage('{"type":"ping","t":0}')).toEqual({
      ok: true,
      message: { type: 'ping', t: 0 },
    });
    expect(parseClientMessage('{"type":"ping","t":-4.5,"extra":true}')).toEqual({
      ok: true,
      message: { type: 'ping', t: -4.5 },
    });
  });

  it('rejects a missing, null, string, boolean, NaN or Infinity t', () => {
    const invalidFrames: readonly string[] = [
      '{"type":"ping"}',
      '{"type":"ping","t":null}',
      '{"type":"ping","t":"123"}',
      '{"type":"ping","t":true}',
      // JSON has no NaN literal: this frame fails to parse and is still bad_message.
      '{"type":"ping","t":NaN}',
      // 1e999 parses to Infinity, which must not reach the hub.
      '{"type":"ping","t":1e999}',
    ];
    for (const frame of invalidFrames) {
      expect(parseClientMessage(frame)).toEqual({ ok: false, error: 'bad_message' });
    }
  });

  it('decodes a pong with a finite numeric t and rejects malformed echoes', () => {
    expect(parseServerMessage('{"type":"pong","t":123}')).toEqual({
      ok: true,
      message: { type: 'pong', t: 123 },
    });
    expect(parseServerMessage('{"type":"pong","t":0,"extra":true}')).toEqual({
      ok: true,
      message: { type: 'pong', t: 0 },
    });

    const invalidFrames: readonly string[] = [
      '{"type":"pong"}',
      '{"type":"pong","t":null}',
      '{"type":"pong","t":"123"}',
      '{"type":"pong","t":false}',
      '{"type":"pong","t":1e999}',
    ];
    for (const frame of invalidFrames) {
      expect(parseServerMessage(frame)).toEqual({ ok: false, error: 'bad_message' });
    }
  });

  it('builds the exact pong echo and encodes it as one JSON frame', () => {
    expect(pongMessage(123)).toEqual({ type: 'pong', t: 123 });
    expect(encodeServerMessage(pongMessage(123))).toBe('{"type":"pong","t":123}');
    expect(pongMessage(0)).toEqual({ type: 'pong', t: 0 });
  });

  it('encodes exactly one ping frame from the client', () => {
    expect(encodeClientMessage({ type: 'ping', t: 123 })).toBe('{"type":"ping","t":123}');
  });
});

/**
 * Parity fixture set copied verbatim from `src/backend/src/game/protocol.test.ts`
 * (AC-15): the same valid events round-trip through both decoders and the same invalid
 * variants are rejected by both. The exact representative frame is pinned below.
 */

/** The pinned representative event (AC-12); its key order is the wire order. */
const ACTIVITY_CUBE_CLEARED: ActivityEvent = {
  id: 1,
  at: 1000,
  serverId: 1,
  type: 'cubeCleared',
  playerId: 'p2',
  name: 'Player 2',
  level: 3,
};

/** One valid fixture per closed event type, each declared in the pinned wire key order. */
const VALID_ACTIVITY_EVENTS: readonly ActivityEvent[] = [
  ACTIVITY_CUBE_CLEARED,
  {
    id: 2,
    at: 2000,
    serverId: 1,
    type: 'fastClear',
    playerId: 'p2',
    name: 'Player 2',
    level: 4,
    elapsedMs: 2500,
  },
  {
    id: 3,
    at: 3000,
    serverId: 1,
    type: 'levelMilestone',
    playerId: 'p2',
    name: 'Player 2',
    level: 5,
  },
  {
    id: 4,
    at: 4000,
    serverId: 1,
    type: 'epicLoot',
    playerId: 'p2',
    name: 'Player 2',
    partId: 'crown-epic',
  },
  {
    id: 5,
    at: 5000,
    serverId: 1,
    type: 'memberJoined',
    playerId: 'p2',
    name: 'Player 2',
  },
  {
    id: 6,
    at: 6000,
    serverId: 1,
    type: 'memberLeft',
    playerId: 'p2',
    name: 'Player 2',
  },
];

/** The all-fields-valid `cubeCleared` payload the invalid matrix mutates. */
const ACTIVITY_BASE: Record<string, unknown> = {
  id: 1,
  at: 1000,
  serverId: 1,
  type: 'cubeCleared',
  playerId: 'p2',
  name: 'Player 2',
  level: 3,
};

/** The same payload with one field absent (a missing field, not an `undefined` value). */
function withoutActivityField(field: string): Record<string, unknown> {
  const copy = { ...ACTIVITY_BASE };
  delete copy[field];
  return copy;
}

const FAST_CLEAR_BASE: Record<string, unknown> = {
  id: 2,
  at: 2000,
  serverId: 1,
  type: 'fastClear',
  playerId: 'p2',
  name: 'Player 2',
  level: 4,
  elapsedMs: 2500,
};

const MILESTONE_BASE: Record<string, unknown> = {
  id: 3,
  at: 3000,
  serverId: 1,
  type: 'levelMilestone',
  playerId: 'p2',
  name: 'Player 2',
  level: 5,
};

const EPIC_LOOT_BASE: Record<string, unknown> = {
  id: 4,
  at: 4000,
  serverId: 1,
  type: 'epicLoot',
  playerId: 'p2',
  name: 'Player 2',
  partId: 'crown-epic',
};

/** Every invalid variant of the shared validation matrix (spec § Protocol validation matrix). */
const INVALID_ACTIVITY_EVENTS: ReadonlyArray<readonly [string, unknown]> = [
  ['a non-object null', null],
  ['an array', [ACTIVITY_BASE]],
  ['a bare string', 'activityEvent'],
  ['a number', 42],
  ['a missing id', withoutActivityField('id')],
  ['an id of 0', { ...ACTIVITY_BASE, id: 0 }],
  ['a negative id', { ...ACTIVITY_BASE, id: -1 }],
  ['a fractional id', { ...ACTIVITY_BASE, id: 1.5 }],
  ['a string id', { ...ACTIVITY_BASE, id: '1' }],
  ['a null id', { ...ACTIVITY_BASE, id: null }],
  ['a missing at', withoutActivityField('at')],
  ['a negative at', { ...ACTIVITY_BASE, at: -1 }],
  ['a NaN at', { ...ACTIVITY_BASE, at: Number.NaN }],
  ['an Infinity at', { ...ACTIVITY_BASE, at: Number.POSITIVE_INFINITY }],
  ['a string at', { ...ACTIVITY_BASE, at: '0' }],
  ['a null at', { ...ACTIVITY_BASE, at: null }],
  ['a missing serverId', withoutActivityField('serverId')],
  ['a serverId of 0', { ...ACTIVITY_BASE, serverId: 0 }],
  ['a negative serverId', { ...ACTIVITY_BASE, serverId: -2 }],
  ['a fractional serverId', { ...ACTIVITY_BASE, serverId: 2.5 }],
  ['a string serverId', { ...ACTIVITY_BASE, serverId: '1' }],
  ['a null serverId', { ...ACTIVITY_BASE, serverId: null }],
  ['a missing type', withoutActivityField('type')],
  ['a type with trailing space', { ...ACTIVITY_BASE, type: 'cubeCleared ' }],
  ['an unknown type', { ...ACTIVITY_BASE, type: 'unknown' }],
  ['a null type', { ...ACTIVITY_BASE, type: null }],
  ['a missing playerId', withoutActivityField('playerId')],
  ['an empty playerId', { ...ACTIVITY_BASE, playerId: '' }],
  ['a null playerId', { ...ACTIVITY_BASE, playerId: null }],
  ['a numeric playerId', { ...ACTIVITY_BASE, playerId: 7 }],
  ['a missing name', withoutActivityField('name')],
  ['an empty name', { ...ACTIVITY_BASE, name: '' }],
  ['a null name', { ...ACTIVITY_BASE, name: null }],
  ['a numeric name', { ...ACTIVITY_BASE, name: 7 }],
  ['a missing level on cubeCleared', withoutActivityField('level')],
  ['a level of 0 on cubeCleared', { ...ACTIVITY_BASE, level: 0 }],
  ['a negative level on cubeCleared', { ...ACTIVITY_BASE, level: -1 }],
  ['a fractional level on cubeCleared', { ...ACTIVITY_BASE, level: 1.5 }],
  ['a null level on cubeCleared', { ...ACTIVITY_BASE, level: null }],
  ['a missing level on levelMilestone', { ...MILESTONE_BASE, level: undefined }],
  ['a level of 0 on levelMilestone', { ...MILESTONE_BASE, level: 0 }],
  ['a missing level on fastClear', { ...FAST_CLEAR_BASE, level: undefined }],
  ['a negative level on fastClear', { ...FAST_CLEAR_BASE, level: -4 }],
  ['a missing elapsedMs on fastClear', { ...FAST_CLEAR_BASE, elapsedMs: undefined }],
  ['a negative elapsedMs', { ...FAST_CLEAR_BASE, elapsedMs: -1 }],
  ['a NaN elapsedMs', { ...FAST_CLEAR_BASE, elapsedMs: Number.NaN }],
  ['an Infinity elapsedMs', { ...FAST_CLEAR_BASE, elapsedMs: Number.POSITIVE_INFINITY }],
  ['a null elapsedMs', { ...FAST_CLEAR_BASE, elapsedMs: null }],
  ['a string elapsedMs', { ...FAST_CLEAR_BASE, elapsedMs: '2500' }],
  ['a missing partId on epicLoot', { ...EPIC_LOOT_BASE, partId: undefined }],
  ['an empty partId', { ...EPIC_LOOT_BASE, partId: '' }],
  ['a null partId', { ...EPIC_LOOT_BASE, partId: null }],
  ['a numeric partId', { ...EPIC_LOOT_BASE, partId: 7 }],
];

/** The exact encoded representative frame (AC-12), byte-identical to the backend's. */
const ACTIVITY_FRAME =
  '{"type":"activityEvent","event":{"id":1,"at":1000,"serverId":1,"type":"cubeCleared","playerId":"p2","name":"Player 2","level":3}}';

describe('activity feed wire catalog (AC-15)', () => {
  it('pins the 20-event ring limit', () => {
    expect(ACTIVITY_FEED_LIMIT).toBe(20);
  });

  it('pins the exact representative encoded frame', () => {
    expect(encodeServerMessage(activityEventMessage(ACTIVITY_CUBE_CLEARED))).toBe(ACTIVITY_FRAME);
  });

  it('decodes the exact backend frame to the pinned event', () => {
    expect(parseServerMessage(ACTIVITY_FRAME)).toEqual({
      ok: true,
      message: { type: 'activityEvent', event: ACTIVITY_CUBE_CLEARED },
    });
  });

  it('never accepts a client activityEvent frame (server-only catalog)', () => {
    expect(parseClientMessage(ACTIVITY_FRAME)).toEqual({ ok: false, error: 'bad_message' });
    expect(parseClientMessage('{"type":"activityEvent"}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects a malformed activityEvent frame at the server decoder', () => {
    expect(parseServerMessage('{"type":"activityEvent"}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
    expect(parseServerMessage('{"type":"activityEvent","event":null}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
    expect(
      parseServerMessage(
        '{"type":"activityEvent","event":{"id":0,"at":1000,"serverId":1,"type":"memberJoined","playerId":"p2","name":"Player 2"}}',
      ),
    ).toEqual({ ok: false, error: 'bad_message' });
  });
});

describe('parseActivityEvent — valid payloads (parity table)', () => {
  it.each(VALID_ACTIVITY_EVENTS)('round-trips $type through JSON', (event) => {
    expect(parseActivityEvent(JSON.parse(JSON.stringify(event)))).toEqual(event);
  });

  it('accepts a zero/float at and a zero/float elapsedMs', () => {
    expect(parseActivityEvent({ ...ACTIVITY_CUBE_CLEARED, id: 7, at: 0 })).toEqual({
      ...ACTIVITY_CUBE_CLEARED,
      id: 7,
      at: 0,
    });
    expect(parseActivityEvent({ ...FAST_CLEAR_BASE, at: 999.5, elapsedMs: 0 })).toEqual({
      ...FAST_CLEAR_BASE,
      at: 999.5,
      elapsedMs: 0,
    });
  });

  it('drops unknown extra fields instead of forwarding them', () => {
    expect(
      parseActivityEvent({
        ...ACTIVITY_CUBE_CLEARED,
        accountId: 'account-1',
        token: 'secret',
        extra: { nested: true },
      }),
    ).toEqual(ACTIVITY_CUBE_CLEARED);
    expect(parseActivityEvent({ ...EPIC_LOOT_BASE, level: 9 })).toEqual(EPIC_LOOT_BASE);
  });
});

describe('parseActivityEvent — invalid payloads', () => {
  it.each(INVALID_ACTIVITY_EVENTS)('rejects %s', (_label, payload) => {
    expect(parseActivityEvent(payload)).toBeNull();
  });
});

describe('copyActivityEvent', () => {
  it.each(VALID_ACTIVITY_EVENTS)('copies $type as a fresh pinned-order object', (event) => {
    const copy = copyActivityEvent(event);

    expect(copy).toEqual(event);
    expect(copy).not.toBe(event);
    expect(Object.keys(copy)).toEqual(Object.keys(event));
  });
});

describe('activityEventMessage', () => {
  it.each(VALID_ACTIVITY_EVENTS)('builds and copies a valid $type event', (event) => {
    const message = activityEventMessage(event);

    expect(message).toStrictEqual({ type: 'activityEvent', event });
    if (message.type !== 'activityEvent') {
      throw new Error('expected an activityEvent message');
    }
    expect(message.event).not.toBe(event);
  });

  it('re-validates and copies instead of aliasing the caller object', () => {
    const source: ActivityEvent = { ...ACTIVITY_CUBE_CLEARED };
    const message = activityEventMessage(source);

    source.name = 'Mallory';
    source.level = 9;
    expect(message).toStrictEqual({ type: 'activityEvent', event: ACTIVITY_CUBE_CLEARED });
  });

  it.each(INVALID_ACTIVITY_EVENTS)('throws TypeError for %s', (_label, payload) => {
    expect(() => activityEventMessage(payload as ActivityEvent)).toThrow(
      new TypeError('invalid activityEvent payload'),
    );
  });
});

describe('placement activity ring (AC-15)', () => {
  it('decodes a legacy welcome without activity as an empty feed', () => {
    const result = parseServerMessage(WELCOME_TEXT);
    if (!result.ok || result.message.type !== 'welcome') {
      throw new Error('the pinned legacy welcome frame must decode');
    }
    expect(result.message.activity).toEqual([]);
  });

  it('decodes a newest-first ring as fresh event copies', () => {
    const activity = [{ ...ACTIVITY_CUBE_CLEARED }, { ...VALID_ACTIVITY_EVENTS[1]! }];
    const text = JSON.stringify({ type: 'welcome', ...PLACEMENT, activity });
    const result = parseServerMessage(text);
    if (!result.ok || result.message.type !== 'welcome') {
      throw new Error('expected a welcome message');
    }

    expect(result.message.activity).toEqual([ACTIVITY_CUBE_CLEARED, VALID_ACTIVITY_EVENTS[1]]);
    expect(result.message.activity).not.toBe(activity);
    expect(result.message.activity![0]).not.toBe(activity[0]);

    activity[0]!.name = 'Mallory';
    expect(result.message.activity![0]!.name).toBe('Player 2');
  });

  it('accepts a ring of exactly 20 events', () => {
    const activity = Array.from({ length: ACTIVITY_FEED_LIMIT }, (_, index) => ({
      ...ACTIVITY_CUBE_CLEARED,
      id: index + 1,
    }));
    const result = parseServerMessage(JSON.stringify({ type: 'welcome', ...PLACEMENT, activity }));
    if (!result.ok || result.message.type !== 'welcome') {
      throw new Error('expected a 20-event welcome to decode');
    }
    expect(result.message.activity).toHaveLength(20);
    expect(result.message.activity!.map((event) => event.id)).toEqual(
      Array.from({ length: 20 }, (_, index) => index + 1),
    );
  });

  it('rejects a non-array, an over-long ring or an invalid entry', () => {
    const tooLong = Array.from({ length: ACTIVITY_FEED_LIMIT + 1 }, (_, index) => ({
      ...ACTIVITY_CUBE_CLEARED,
      id: index + 1,
    }));
    const invalidFrames: readonly string[] = [
      JSON.stringify({ type: 'welcome', ...PLACEMENT, activity: 'none' }),
      JSON.stringify({ type: 'welcome', ...PLACEMENT, activity: null }),
      JSON.stringify({ type: 'welcome', ...PLACEMENT, activity: tooLong }),
      JSON.stringify({ type: 'welcome', ...PLACEMENT, activity: [{ ...ACTIVITY_CUBE_CLEARED, id: 0 }] }),
      JSON.stringify({ type: 'worldEntered', ...PLACEMENT, activity: [{}] }),
    ];
    for (const text of invalidFrames) {
      expect(parseServerMessage(text)).toEqual({ ok: false, error: 'bad_message' });
    }
  });
});

/**
 * Parity fixture set copied verbatim from `src/backend/src/game/protocol.test.ts`
 * (AC-15): the same valid snapshots round-trip through both decoders and the same invalid
 * variants are rejected by both. The exact representative frame is pinned below.
 */

/** The pinned representative snapshot (spec § Wire contract); its key order is the wire order. */
function leaderboardSnapshot(): LeaderboardSnapshot {
  return {
    serverId: 1,
    at: 1000,
    entries: [{ playerId: 'p1', name: 'Player 1', cubesCompleted: 2, clicks: 40 }],
    totals: { cubesCompleted: 2, clicks: 40, facesDestroyed: 3 },
  };
}

const LEADERBOARD_SNAPSHOT: LeaderboardSnapshot = leaderboardSnapshot();

/** One ranked-row fixture the invalid matrix mutates. */
function leaderboardEntryFixture(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    playerId: 'p1',
    name: 'Player 1',
    cubesCompleted: 2,
    clicks: 40,
    ...overrides,
  };
}

/** The all-fields-valid snapshot payload the invalid matrix mutates. */
function leaderboardBase(): Record<string, unknown> {
  return {
    serverId: 1,
    at: 1000,
    entries: [leaderboardEntryFixture({})],
    totals: { cubesCompleted: 2, clicks: 40, facesDestroyed: 3 },
  };
}

/** `n` valid ranked rows (0-based counters, so every total is derivable by hand). */
function leaderboardEntries(count: number): Array<Record<string, unknown>> {
  return Array.from({ length: count }, (_, index) => ({
    playerId: `p${index + 1}`,
    name: `Player ${index + 1}`,
    cubesCompleted: index,
    clicks: index * 10,
  }));
}

/** The valid payload with one top-level field absent (a missing key, not `undefined`). */
function withoutLeaderboardField(field: string): Record<string, unknown> {
  const payload = leaderboardBase();
  delete payload[field];
  return payload;
}

/** The valid payload with one ranked-row field absent. */
function withoutLeaderboardEntryField(field: string): Record<string, unknown> {
  const entry = leaderboardEntryFixture({});
  delete entry[field];
  return { ...leaderboardBase(), entries: [entry] };
}

/** The valid payload with one totals field absent. */
function withoutLeaderboardTotalField(field: string): Record<string, unknown> {
  const totals: Record<string, unknown> = {
    cubesCompleted: 2,
    clicks: 40,
    facesDestroyed: 3,
  };
  delete totals[field];
  return { ...leaderboardBase(), totals };
}

/** The valid payload with one ranked-row field overridden. */
function withLeaderboardEntry(overrides: Record<string, unknown>): Record<string, unknown> {
  return { ...leaderboardBase(), entries: [leaderboardEntryFixture(overrides)] };
}

/** The valid payload with one totals field overridden. */
function withLeaderboardTotals(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    ...leaderboardBase(),
    totals: { cubesCompleted: 2, clicks: 40, facesDestroyed: 3, ...overrides },
  };
}

/** Every invalid variant of the shared validation matrix (spec § Protocol validation matrix). */
const INVALID_LEADERBOARD_SNAPSHOTS: ReadonlyArray<readonly [string, unknown]> = [
  ['a non-object null', null],
  ['an array payload', [leaderboardBase()]],
  ['a bare string payload', 'leaderboardUpdate'],
  ['a number payload', 42],
  ['a missing serverId', withoutLeaderboardField('serverId')],
  ['a serverId of 0', { ...leaderboardBase(), serverId: 0 }],
  ['a negative serverId', { ...leaderboardBase(), serverId: -1 }],
  ['a fractional serverId', { ...leaderboardBase(), serverId: 1.5 }],
  ['a string serverId', { ...leaderboardBase(), serverId: '1' }],
  ['a null serverId', { ...leaderboardBase(), serverId: null }],
  ['a missing at', withoutLeaderboardField('at')],
  ['a negative at', { ...leaderboardBase(), at: -1 }],
  ['a NaN at', { ...leaderboardBase(), at: Number.NaN }],
  ['an Infinity at', { ...leaderboardBase(), at: Number.POSITIVE_INFINITY }],
  ['a string at', { ...leaderboardBase(), at: '0' }],
  ['a null at', { ...leaderboardBase(), at: null }],
  ['a missing entries array', withoutLeaderboardField('entries')],
  ['a non-array entries value', { ...leaderboardBase(), entries: {} }],
  ['a null entries value', { ...leaderboardBase(), entries: null }],
  ['six entries', { ...leaderboardBase(), entries: leaderboardEntries(6) }],
  ['a non-object entry', { ...leaderboardBase(), entries: [7] }],
  ['an entry missing playerId', withoutLeaderboardEntryField('playerId')],
  ['an empty playerId', withLeaderboardEntry({ playerId: '' })],
  ['a null playerId', withLeaderboardEntry({ playerId: null })],
  ['a numeric playerId', withLeaderboardEntry({ playerId: 7 })],
  ['an entry missing name', withoutLeaderboardEntryField('name')],
  ['an empty name', withLeaderboardEntry({ name: '' })],
  ['a null name', withLeaderboardEntry({ name: null })],
  ['a numeric name', withLeaderboardEntry({ name: 7 })],
  ['an entry missing cubesCompleted', withoutLeaderboardEntryField('cubesCompleted')],
  ['a negative cubesCompleted', withLeaderboardEntry({ cubesCompleted: -1 })],
  ['a fractional cubesCompleted', withLeaderboardEntry({ cubesCompleted: 1.5 })],
  ['a NaN cubesCompleted', withLeaderboardEntry({ cubesCompleted: Number.NaN })],
  ['a string cubesCompleted', withLeaderboardEntry({ cubesCompleted: '1' })],
  ['a null cubesCompleted', withLeaderboardEntry({ cubesCompleted: null })],
  ['an entry missing clicks', withoutLeaderboardEntryField('clicks')],
  ['a negative clicks', withLeaderboardEntry({ clicks: -1 })],
  ['a fractional clicks', withLeaderboardEntry({ clicks: 1.5 })],
  ['a NaN clicks', withLeaderboardEntry({ clicks: Number.NaN })],
  ['a string clicks', withLeaderboardEntry({ clicks: '1' })],
  ['a null clicks', withLeaderboardEntry({ clicks: null })],
  ['a missing totals object', withoutLeaderboardField('totals')],
  ['a null totals object', { ...leaderboardBase(), totals: null }],
  ['an array totals object', { ...leaderboardBase(), totals: [] }],
  ['missing totals.cubesCompleted', withoutLeaderboardTotalField('cubesCompleted')],
  ['negative totals.cubesCompleted', withLeaderboardTotals({ cubesCompleted: -1 })],
  ['fractional totals.cubesCompleted', withLeaderboardTotals({ cubesCompleted: 1.5 })],
  ['NaN totals.cubesCompleted', withLeaderboardTotals({ cubesCompleted: Number.NaN })],
  ['string totals.cubesCompleted', withLeaderboardTotals({ cubesCompleted: '1' })],
  ['null totals.cubesCompleted', withLeaderboardTotals({ cubesCompleted: null })],
  ['missing totals.clicks', withoutLeaderboardTotalField('clicks')],
  ['negative totals.clicks', withLeaderboardTotals({ clicks: -1 })],
  ['fractional totals.clicks', withLeaderboardTotals({ clicks: 1.5 })],
  ['NaN totals.clicks', withLeaderboardTotals({ clicks: Number.NaN })],
  ['string totals.clicks', withLeaderboardTotals({ clicks: '1' })],
  ['null totals.clicks', withLeaderboardTotals({ clicks: null })],
  ['missing totals.facesDestroyed', withoutLeaderboardTotalField('facesDestroyed')],
  ['negative totals.facesDestroyed', withLeaderboardTotals({ facesDestroyed: -1 })],
  ['fractional totals.facesDestroyed', withLeaderboardTotals({ facesDestroyed: 1.5 })],
  ['NaN totals.facesDestroyed', withLeaderboardTotals({ facesDestroyed: Number.NaN })],
  ['string totals.facesDestroyed', withLeaderboardTotals({ facesDestroyed: '1' })],
  ['null totals.facesDestroyed', withLeaderboardTotals({ facesDestroyed: null })],
];

/** The exact encoded representative frame (AC-14), byte-identical to the backend's. */
const LEADERBOARD_FRAME =
  '{"type":"leaderboardUpdate","leaderboard":{"serverId":1,"at":1000,"entries":[{"playerId":"p1","name":"Player 1","cubesCompleted":2,"clicks":40}],"totals":{"cubesCompleted":2,"clicks":40,"facesDestroyed":3}}}';

describe('leaderboard wire catalog (AC-15)', () => {
  it('pins the top-five row cap', () => {
    expect(LEADERBOARD_TOP_LIMIT).toBe(5);
  });

  it('pins the exact representative encoded frame', () => {
    expect(encodeServerMessage(leaderboardUpdateMessage(leaderboardSnapshot()))).toBe(
      LEADERBOARD_FRAME,
    );
  });

  it('decodes the exact backend frame to the pinned snapshot', () => {
    expect(parseServerMessage(LEADERBOARD_FRAME)).toEqual({
      ok: true,
      message: { type: 'leaderboardUpdate', leaderboard: LEADERBOARD_SNAPSHOT },
    });
  });

  it('never accepts a client leaderboardUpdate frame (server-only catalog)', () => {
    expect(parseClientMessage(LEADERBOARD_FRAME)).toEqual({ ok: false, error: 'bad_message' });
    expect(parseClientMessage('{"type":"leaderboardUpdate"}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
    expect(parseClientMessage('{"type":"leaderboardUpdate","clicks":5}')).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('rejects a malformed leaderboardUpdate frame at the server decoder', () => {
    const invalidFrames: readonly string[] = [
      '{"type":"leaderboardUpdate"}',
      '{"type":"leaderboardUpdate","leaderboard":null}',
      JSON.stringify({
        type: 'leaderboardUpdate',
        leaderboard: { ...leaderboardBase(), serverId: 0 },
      }),
      JSON.stringify({
        type: 'leaderboardUpdate',
        leaderboard: { ...leaderboardBase(), entries: leaderboardEntries(6) },
      }),
    ];
    for (const text of invalidFrames) {
      expect(parseServerMessage(text)).toEqual({ ok: false, error: 'bad_message' });
    }
  });
});

describe('parseLeaderboardSnapshot — valid payloads (parity table)', () => {
  it('round-trips the pinned representative snapshot as a fresh copy', () => {
    const parsed = parseLeaderboardSnapshot(JSON.parse(JSON.stringify(LEADERBOARD_SNAPSHOT)));

    expect(parsed).toStrictEqual(LEADERBOARD_SNAPSHOT);
    expect(parsed).not.toBe(LEADERBOARD_SNAPSHOT);
    expect(parsed!.entries).not.toBe(LEADERBOARD_SNAPSHOT.entries);
    expect(parsed!.entries[0]).not.toBe(LEADERBOARD_SNAPSHOT.entries[0]);
    expect(parsed!.totals).not.toBe(LEADERBOARD_SNAPSHOT.totals);
  });

  it('accepts an empty ranking with a zero clock and zero totals', () => {
    expect(
      parseLeaderboardSnapshot({
        serverId: 2,
        at: 0,
        entries: [],
        totals: { cubesCompleted: 0, clicks: 0, facesDestroyed: 0 },
      }),
    ).toStrictEqual({
      serverId: 2,
      at: 0,
      entries: [],
      totals: { cubesCompleted: 0, clicks: 0, facesDestroyed: 0 },
    });
  });

  it('accepts exactly five entries and a fractional at', () => {
    const entries = leaderboardEntries(5);

    expect(
      parseLeaderboardSnapshot({
        serverId: 3,
        at: 1234.5,
        entries,
        totals: { cubesCompleted: 10, clicks: 100, facesDestroyed: 5 },
      }),
    ).toStrictEqual({
      serverId: 3,
      at: 1234.5,
      entries,
      totals: { cubesCompleted: 10, clicks: 100, facesDestroyed: 5 },
    });
  });

  it('drops unknown extra fields at every level', () => {
    const parsed = parseLeaderboardSnapshot({
      ...leaderboardBase(),
      rank: 99,
      accountId: 'acct-1',
      entries: [
        leaderboardEntryFixture({ accountId: 'acct-1', coins: 9, token: 'secret' }),
      ],
      totals: { cubesCompleted: 2, clicks: 40, facesDestroyed: 3, coins: 9 },
    });

    expect(parsed).toStrictEqual(LEADERBOARD_SNAPSHOT);
  });

  it('copies the input entries and totals so later mutations cannot leak in', () => {
    const entries = leaderboardEntries(2);
    const totals = { cubesCompleted: 1, clicks: 10, facesDestroyed: 2 };
    const parsed = parseLeaderboardSnapshot({ serverId: 1, at: 5, entries, totals });

    entries[0]!.clicks = 999;
    entries.push(leaderboardEntryFixture({}));
    totals.clicks = 999;

    expect(parsed).toStrictEqual({
      serverId: 1,
      at: 5,
      entries: [
        { playerId: 'p1', name: 'Player 1', cubesCompleted: 0, clicks: 0 },
        { playerId: 'p2', name: 'Player 2', cubesCompleted: 1, clicks: 10 },
      ],
      totals: { cubesCompleted: 1, clicks: 10, facesDestroyed: 2 },
    });
  });
});

describe('parseLeaderboardSnapshot — invalid payloads', () => {
  it.each(INVALID_LEADERBOARD_SNAPSHOTS)('rejects %s', (_label, payload) => {
    expect(parseLeaderboardSnapshot(payload)).toBeNull();
  });
});

describe('copyLeaderboardSnapshot', () => {
  it('returns an equal deep copy with fresh nested objects', () => {
    const snapshot = leaderboardSnapshot();
    const copy = copyLeaderboardSnapshot(snapshot);

    expect(copy).toStrictEqual(snapshot);
    expect(copy).not.toBe(snapshot);
    expect(copy.entries).not.toBe(snapshot.entries);
    expect(copy.entries[0]).not.toBe(snapshot.entries[0]);
    expect(copy.totals).not.toBe(snapshot.totals);

    copy.entries[0]!.clicks = 999;
    copy.totals.cubesCompleted = 999;
    expect(snapshot).toStrictEqual(LEADERBOARD_SNAPSHOT);
  });

  it('throws TypeError instead of copying an invalid snapshot', () => {
    expect(() =>
      copyLeaderboardSnapshot({
        ...leaderboardSnapshot(),
        serverId: 0,
      }),
    ).toThrow(new TypeError('invalid leaderboard snapshot'));
    expect(() =>
      copyLeaderboardSnapshot({
        ...leaderboardSnapshot(),
        entries: leaderboardEntries(6) as unknown as LeaderboardSnapshot['entries'],
      }),
    ).toThrow(new TypeError('invalid leaderboard snapshot'));
  });
});

describe('leaderboardUpdateMessage', () => {
  it('builds the frame with a fresh copied snapshot', () => {
    const snapshot = leaderboardSnapshot();
    const message = leaderboardUpdateMessage(snapshot);

    expect(message).toStrictEqual({ type: 'leaderboardUpdate', leaderboard: snapshot });
    if (message.type !== 'leaderboardUpdate') {
      throw new Error('expected a leaderboardUpdate message');
    }
    expect(message.leaderboard).not.toBe(snapshot);
    expect(message.leaderboard.entries[0]).not.toBe(snapshot.entries[0]);
    expect(message.leaderboard.totals).not.toBe(snapshot.totals);

    snapshot.entries[0]!.clicks = 999;
    snapshot.totals.facesDestroyed = 999;
    expect(message).toStrictEqual({
      type: 'leaderboardUpdate',
      leaderboard: LEADERBOARD_SNAPSHOT,
    });
  });

  it.each(INVALID_LEADERBOARD_SNAPSHOTS)(
    'throws TypeError for %s',
    (_label, payload) => {
      expect(() => leaderboardUpdateMessage(payload as LeaderboardSnapshot)).toThrow(
        new TypeError('invalid leaderboardUpdate payload'),
      );
    },
  );

  it('round-trips through the wire codec', () => {
    const encoded = encodeServerMessage(leaderboardUpdateMessage(leaderboardSnapshot()));
    const decoded = JSON.parse(encoded) as { leaderboard: unknown };

    expect(parseLeaderboardSnapshot(decoded.leaderboard)).toStrictEqual(LEADERBOARD_SNAPSHOT);
  });
});

describe('placement leaderboard field (AC-15)', () => {
  it('decodes welcome.leaderboard as a fresh copy', () => {
    const source: LeaderboardSnapshot = {
      ...leaderboardSnapshot(),
      entries: leaderboardSnapshot().entries.map((entry) => ({ ...entry })),
      totals: { ...leaderboardSnapshot().totals },
    };
    const result = parseServerMessage(
      JSON.stringify({ type: 'welcome', ...PLACEMENT, leaderboard: source }),
    );
    if (!result.ok || result.message.type !== 'welcome') {
      throw new Error('expected a welcome message');
    }

    expect(result.message.leaderboard).toStrictEqual(LEADERBOARD_SNAPSHOT);
    expect(result.message.leaderboard).not.toBe(source);
    expect(result.message.leaderboard!.entries).not.toBe(source.entries);
    expect(result.message.leaderboard!.entries[0]).not.toBe(source.entries[0]);
    expect(result.message.leaderboard!.totals).not.toBe(source.totals);

    source.entries[0]!.clicks = 999;
    expect(result.message.leaderboard!.entries[0]!.clicks).toBe(40);
  });

  it('decodes worldEntered.leaderboard with the matching enclosing serverId', () => {
    const result = parseServerMessage(
      JSON.stringify({
        type: 'worldEntered',
        ...PLACEMENT,
        serverId: 3,
        leaderboard: { ...LEADERBOARD_SNAPSHOT, serverId: 3 },
      }),
    );
    if (!result.ok || result.message.type !== 'worldEntered') {
      throw new Error('expected a worldEntered message');
    }

    expect(result.message.leaderboard).toStrictEqual({
      ...LEADERBOARD_SNAPSHOT,
      serverId: 3,
    });
  });

  it('omits leaderboard for a legacy welcome or worldEntered without it', () => {
    const welcome = parseServerMessage(WELCOME_TEXT);
    if (!welcome.ok || welcome.message.type !== 'welcome') {
      throw new Error('the pinned legacy welcome frame must decode');
    }
    expect(welcome.message.leaderboard).toBeUndefined();
    expect(welcome.message).not.toHaveProperty('leaderboard');

    const entered = parseServerMessage(WELCOME_TEXT.replace('"type":"welcome"', '"type":"worldEntered"'));
    if (!entered.ok || entered.message.type !== 'worldEntered') {
      throw new Error('the pinned legacy worldEntered frame must decode');
    }
    expect(entered.message.leaderboard).toBeUndefined();
    expect(entered.message).not.toHaveProperty('leaderboard');
  });

  it('rejects a non-object, over-long, invalid or server-mismatched placement leaderboard', () => {
    const invalidFrames: readonly string[] = [
      JSON.stringify({ type: 'welcome', ...PLACEMENT, leaderboard: 'none' }),
      JSON.stringify({ type: 'welcome', ...PLACEMENT, leaderboard: null }),
      JSON.stringify({
        type: 'welcome',
        ...PLACEMENT,
        leaderboard: { ...leaderboardBase(), entries: leaderboardEntries(6) },
      }),
      JSON.stringify({
        type: 'welcome',
        ...PLACEMENT,
        leaderboard: { ...leaderboardBase(), entries: [{ clicks: 1 }] },
      }),
      JSON.stringify({
        type: 'welcome',
        ...PLACEMENT,
        leaderboard: { ...leaderboardBase(), serverId: 2 },
      }),
      JSON.stringify({ type: 'worldEntered', ...PLACEMENT, leaderboard: { ...leaderboardBase(), serverId: 2 } }),
    ];
    for (const text of invalidFrames) {
      expect(parseServerMessage(text)).toEqual({ ok: false, error: 'bad_message' });
    }
  });

  it('drops unknown extra fields inside the placement leaderboard', () => {
    const result = parseServerMessage(
      JSON.stringify({
        type: 'welcome',
        ...PLACEMENT,
        leaderboard: {
          ...leaderboardBase(),
          accountId: 'acct-1',
          entries: [leaderboardEntryFixture({ coins: 9, token: 'secret' })],
        },
      }),
    );
    if (!result.ok || result.message.type !== 'welcome') {
      throw new Error('expected a welcome message');
    }

    expect(result.message.leaderboard).toStrictEqual(LEADERBOARD_SNAPSHOT);
  });
});

/**
 * Parity fixture set copied verbatim from `src/backend/src/game/protocol.test.ts`
 * (`presence-and-activity-liveness`, AC-8/AC-10/AC-11): the backend's `leave` fixtures and
 * expectations are replayed here unchanged, and the TTL constant is the mirrored value.
 */
describe('client leave — additive self-only frame (AC-8)', () => {
  it('decodes the exact {type:"leave"} fixture to the empty payload', () => {
    expect(parseClientMessage('{"type":"leave"}')).toStrictEqual({
      ok: true,
      message: { type: 'leave' },
    });
  });

  it('drops every extra field, including a forged playerId and reason', () => {
    expect(
      parseClientMessage('{"type":"leave","playerId":"p2","reason":"left","nested":{"a":[1]}}'),
    ).toStrictEqual({ ok: true, message: { type: 'leave' } });
  });

  it('re-encodes the decoded message as exactly the additive wire frame', () => {
    const parsed = parseClientMessage('{"type":"leave","playerId":"p2"}');
    if (!parsed.ok) {
      throw new Error('expected leave to decode');
    }
    expect(JSON.stringify(parsed.message)).toBe('{"type":"leave"}');
    expect(encodeClientMessage(parsed.message)).toBe('{"type":"leave"}');
  });

  it.each([
    '{"type":"leave"',
    '{"type":"leave"} trailing',
    '{"type":"LEAVE"}',
    '{"type":" leave"}',
    '{"type":"leave "}',
    '{"type":"leaveMember","playerId":"p2"}',
  ])('rejects the malformed or unknown frame %j with bad_message', (frame) => {
    expect(parseClientMessage(frame)).toStrictEqual({ ok: false, error: 'bad_message' });
  });

  it('adds no client message that can remove another member', () => {
    // The only removal-shaped client frame is the self-only `leave`; the server broadcast
    // `memberLeft` stays server-only even with a complete, valid-looking payload.
    expect(
      parseClientMessage('{"type":"memberLeft","playerId":"p2","reason":"left"}'),
    ).toStrictEqual({ ok: false, error: 'bad_message' });
    expect(parseClientMessage('{"type":"memberLeft"}')).toStrictEqual({
      ok: false,
      error: 'bad_message',
    });
  });
});

describe('ACTIVITY_EVENT_TTL_MS (AC-11)', () => {
  it('pins the 5000 ms activity lifetime mirrored from the backend', () => {
    expect(ACTIVITY_EVENT_TTL_MS).toBe(5000);
  });
});

describe('server catalog unchanged by leave and the TTL (AC-10)', () => {
  it('adds no server message variant for leave', () => {
    expect(parseServerMessage('{"type":"leave"}')).toStrictEqual({
      ok: false,
      error: 'bad_message',
    });
    expect(parseServerMessage('{"type":"leave","playerId":"p2"}')).toStrictEqual({
      ok: false,
      error: 'bad_message',
    });
  });

  it('drops any presence/connected field instead of shaping the welcome', () => {
    const text = WELCOME_TEXT.replace(
      '{"type":"welcome"',
      '{"type":"welcome","presence":"connected","connected":true',
    );

    expect(parseServerMessage(text)).toStrictEqual({
      ok: true,
      message: { type: 'welcome', ...PLACEMENT },
    });
  });

  it('still decodes the pinned representative welcome fixture unchanged', () => {
    expect(parseServerMessage(WELCOME_TEXT)).toStrictEqual({
      ok: true,
      message: { type: 'welcome', ...PLACEMENT },
    });
  });
});

/**
 * Appearance parity fixtures (`remote-spaceship-customization` T7), copied verbatim from
 * `src/backend/src/game/protocol.test.ts` (AC-7/AC-8/AC-9): the same records, the same
 * boundaries and the same rejection matrix, so the two ends cannot drift.
 */
const SLOT_KEYS_V3 = [
  'hull',
  'nose',
  'cockpit',
  'wing-left',
  'wing-right',
  'engine-left',
  'engine-right',
  'ignition-left',
  'ignition-right',
  'tail-fin',
  'shot',
] as const;

/** A valid full appearance: one real v3 id per slot, in catalog key order. */
const FULL_APPEARANCE: Record<string, string> = {
  hull: 'hull-obsidian',
  nose: 'nose-crimson',
  cockpit: 'cockpit-amber',
  'wing-left': 'wing-left-gold',
  'wing-right': 'wing-right-silver',
  'engine-left': 'engine-left-vector',
  'engine-right': 'engine-right-nova',
  'ignition-left': 'ignition-left-blue',
  'ignition-right': 'ignition-right-plasma',
  'tail-fin': 'tail-fin-comet',
  shot: 'shot-kite-solar',
};

/**
 * The worst-case valid appearance of AC-2/AC-14: every slot equipped with its longest catalog
 * id (`<slot>-bulwark-crimson`; the longest overall is `ignition-right-bulwark-crimson`, 30
 * characters). Its JSON encoding is 435 UTF-8 bytes, the `setAppearance` frame is 473 B and the
 * `memberAppearance` frame is 492 B.
 */
const LONGEST_APPEARANCE: Record<string, string> = {
  hull: 'hull-bulwark-crimson',
  nose: 'nose-bulwark-crimson',
  cockpit: 'cockpit-bulwark-crimson',
  'wing-left': 'wing-left-bulwark-crimson',
  'wing-right': 'wing-right-bulwark-crimson',
  'engine-left': 'engine-left-bulwark-crimson',
  'engine-right': 'engine-right-bulwark-crimson',
  'ignition-left': 'ignition-left-bulwark-crimson',
  'ignition-right': 'ignition-right-bulwark-crimson',
  'tail-fin': 'tail-fin-bulwark-crimson',
  shot: 'shot-bulwark-crimson',
};

/**
 * An appearance whose JSON encoding is exactly {@link APPEARANCE_JSON_MAX_BYTES} (700) bytes:
 * 20 emoji per value are 40 UTF-16 units / 80 UTF-8 bytes, and the ASCII paddings bring the
 * 11 values to 537 bytes, which is exactly 700 once the object overhead (163 B) is added.
 */
const APPEARANCE_700_BYTES: Record<string, string> = {
  hull: '🚀'.repeat(20),
  nose: '🚀'.repeat(20),
  cockpit: '🚀'.repeat(20),
  'wing-left': '🚀'.repeat(20),
  'wing-right': '🚀'.repeat(20),
  'engine-left': 'a'.repeat(40),
  'engine-right': 'a'.repeat(40),
  'ignition-left': 'a'.repeat(40),
  'ignition-right': 'a'.repeat(15),
  'tail-fin': 'a',
  shot: 'a',
};

/** The same record with one extra ASCII byte: a 701-byte encoded appearance (rejected). */
const APPEARANCE_701_BYTES: Record<string, string> = {
  ...APPEARANCE_700_BYTES,
  'ignition-right': 'a'.repeat(16),
};

/** The UTF-8 byte length of a JSON-encoded value (the backend uses `Buffer.byteLength`). */
function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** Every invalid appearance the shared codec must reject (AC-7/AC-9). */
const INVALID_APPEARANCES: ReadonlyArray<readonly [string, unknown]> = [
  ['a missing value', undefined],
  ['a null value', null],
  ['an array value', ['hull-obsidian']],
  ['a bare string value', 'hull-obsidian'],
  ['a number value', 42],
  ['twelve entries (one slot too many)', { ...FULL_APPEARANCE, drone: 'drone-bulwark-crimson' }],
  ['an unknown slot key', { hull: 'hull-obsidian', laser: 'laser-bulwark-crimson' }],
  ['the legacy body alias', { body: 'body-gold' }],
  ['the legacy wings alias', { wings: 'wings-silver' }],
  ['an empty part id', { hull: '' }],
  ['a numeric part id', { hull: 7 }],
  ['a null part id', { hull: null }],
  ['an array part id', { hull: ['hull-obsidian'] }],
  ['a 41-character part id', { hull: 'h'.repeat(APPEARANCE_VALUE_MAX_LENGTH + 1) }],
  ['a 701-byte encoded appearance', APPEARANCE_701_BYTES],
];

/** A member that carries the public appearance projection (AC-7). */
const P3: MemberState = {
  playerId: 'p3',
  name: 'Player 3',
  position: { x: 11.803579717001593, y: 36.32768297475154 },
  levelIndex: 1,
  gridSize: 4,
  styleId: 'crimson-alloy',
  removedIds: ['front:0:0'],
  yawSteps: 1,
  pitchSteps: -1,
  appearance: FULL_APPEARANCE,
};

describe('appearance projection bounds (AC-7/AC-9/AC-14)', () => {
  it('pins the appearance bounds mirrored from the backend', () => {
    expect(APPEARANCE_MAX_ENTRIES).toBe(11);
    expect(APPEARANCE_VALUE_MAX_LENGTH).toBe(40);
    expect(APPEARANCE_JSON_MAX_BYTES).toBe(700);
  });

  it('accepts the full 11-slot appearance as a fresh copy', () => {
    expect(Object.keys(FULL_APPEARANCE)).toStrictEqual([...SLOT_KEYS_V3]);
    expect(Object.keys(FULL_APPEARANCE)).toHaveLength(APPEARANCE_MAX_ENTRIES);

    const parsed = parseAppearance(FULL_APPEARANCE);

    expect(parsed).toStrictEqual({
      hull: 'hull-obsidian',
      nose: 'nose-crimson',
      cockpit: 'cockpit-amber',
      'wing-left': 'wing-left-gold',
      'wing-right': 'wing-right-silver',
      'engine-left': 'engine-left-vector',
      'engine-right': 'engine-right-nova',
      'ignition-left': 'ignition-left-blue',
      'ignition-right': 'ignition-right-plasma',
      'tail-fin': 'tail-fin-comet',
      shot: 'shot-kite-solar',
    });
    expect(parsed).not.toBe(FULL_APPEARANCE);
    expect(Object.keys(parsed!)).toStrictEqual([...SLOT_KEYS_V3]);

    parsed!.hull = 'hull-gold';
    expect(FULL_APPEARANCE.hull).toBe('hull-obsidian');
  });

  it('accepts the empty appearance record', () => {
    expect(parseAppearance({})).toStrictEqual({});
  });

  it('accepts the exact 40-character value boundary', () => {
    const boundary = 'h'.repeat(APPEARANCE_VALUE_MAX_LENGTH);

    expect(parseAppearance({ hull: boundary })).toStrictEqual({ hull: boundary });
  });

  it('accepts an encoded appearance of exactly 700 bytes and rejects 701', () => {
    expect(utf8Bytes(JSON.stringify(APPEARANCE_700_BYTES))).toBe(700);
    expect(parseAppearance(APPEARANCE_700_BYTES)).toStrictEqual(APPEARANCE_700_BYTES);

    expect(utf8Bytes(JSON.stringify(APPEARANCE_701_BYTES))).toBe(701);
    expect(parseAppearance(APPEARANCE_701_BYTES)).toBeNull();
  });

  it.each(INVALID_APPEARANCES)('rejects %s', (_label, value) => {
    expect(parseAppearance(value)).toBeNull();
  });
});

describe('memberAppearanceOf (AC-7)', () => {
  it('returns the normalized copy for a member that carries a valid appearance', () => {
    const appearance = memberAppearanceOf(P3);

    expect(appearance).toStrictEqual(FULL_APPEARANCE);
    expect(appearance).not.toBe(P3.appearance);

    appearance.hull = 'hull-gold';
    expect(P3.appearance).toStrictEqual(FULL_APPEARANCE);
  });

  it('returns {} for a member without the optional field', () => {
    expect(memberAppearanceOf(P1)).toStrictEqual({});
    expect(memberAppearanceOf({ ...P1, appearance: undefined })).toStrictEqual({});
  });

  it.each(INVALID_APPEARANCES)(
    'returns {} for a member whose appearance is %s',
    (_label, value) => {
      const member: MemberState = {
        ...P1,
        appearance: value as Record<string, string> | undefined,
      };

      expect(memberAppearanceOf(member)).toStrictEqual({});
    },
  );
});

describe('copyAppearance', () => {
  it('copies every entry in order without aliasing the source', () => {
    const copy = copyAppearance(FULL_APPEARANCE);

    expect(copy).toStrictEqual(FULL_APPEARANCE);
    expect(Object.keys(copy)).toStrictEqual([...SLOT_KEYS_V3]);
    expect(copy).not.toBe(FULL_APPEARANCE);

    copy.hull = 'hull-gold';
    expect(FULL_APPEARANCE.hull).toBe('hull-obsidian');
  });
});

describe('parseClientMessage — setAppearance (AC-9, backend parity)', () => {
  it('decodes a two-slot frame to the pinned shape', () => {
    expect(
      parseClientMessage(
        '{"type":"setAppearance","appearance":{"hull":"hull-obsidian","wing-left":"wing-left-gold"}}',
      ),
    ).toStrictEqual({
      ok: true,
      message: {
        type: 'setAppearance',
        appearance: { hull: 'hull-obsidian', 'wing-left': 'wing-left-gold' },
      },
    });
  });

  it('decodes the full 11-slot frame and drops unknown extra fields', () => {
    const frame = JSON.stringify({
      type: 'setAppearance',
      appearance: FULL_APPEARANCE,
      playerId: 'p9',
      nested: { a: [1, 2] },
    });

    expect(parseClientMessage(frame)).toStrictEqual({
      ok: true,
      message: { type: 'setAppearance', appearance: FULL_APPEARANCE },
    });
  });

  it('accepts an empty appearance record', () => {
    expect(parseClientMessage('{"type":"setAppearance","appearance":{}}')).toStrictEqual({
      ok: true,
      message: { type: 'setAppearance', appearance: {} },
    });
  });

  it('accepts the exact 40-character and 700-byte boundaries', () => {
    const boundary = 'h'.repeat(APPEARANCE_VALUE_MAX_LENGTH);

    expect(
      parseClientMessage(JSON.stringify({ type: 'setAppearance', appearance: { hull: boundary } })),
    ).toStrictEqual({
      ok: true,
      message: { type: 'setAppearance', appearance: { hull: boundary } },
    });
    expect(
      parseClientMessage(JSON.stringify({ type: 'setAppearance', appearance: APPEARANCE_700_BYTES })),
    ).toStrictEqual({
      ok: true,
      message: { type: 'setAppearance', appearance: APPEARANCE_700_BYTES },
    });
  });

  it('keeps the whole worst-case setAppearance frame under MAX_MESSAGE_BYTES', () => {
    const parsed = parseClientMessage(
      JSON.stringify({ type: 'setAppearance', appearance: LONGEST_APPEARANCE }),
    );
    if (!parsed.ok) {
      throw new Error('expected setAppearance to decode');
    }
    const encoded = JSON.stringify(parsed.message);

    expect(utf8Bytes(JSON.stringify(LONGEST_APPEARANCE))).toBe(435);
    expect(utf8Bytes(encoded)).toBe(473);
    expect(utf8Bytes(encoded)).toBeLessThanOrEqual(MAX_MESSAGE_BYTES);
  });

  const invalidFrames: ReadonlyArray<readonly [string, string]> = [
    ['a missing appearance', '{"type":"setAppearance"}'],
    ['a null appearance', '{"type":"setAppearance","appearance":null}'],
    ['an array appearance', '{"type":"setAppearance","appearance":[]}'],
    ['a string appearance', '{"type":"setAppearance","appearance":"hull-obsidian"}'],
    ['a number appearance', '{"type":"setAppearance","appearance":7}'],
    [
      'twelve entries',
      JSON.stringify({ type: 'setAppearance', appearance: { ...FULL_APPEARANCE, drone: 'drone-bulwark-crimson' } }),
    ],
    [
      'an unknown slot key',
      '{"type":"setAppearance","appearance":{"hull":"hull-obsidian","laser":"laser-bulwark-crimson"}}',
    ],
    ['a legacy slot key', '{"type":"setAppearance","appearance":{"body":"body-gold"}}'],
    ['a __proto__ key', '{"type":"setAppearance","appearance":{"__proto__":"hull-obsidian"}}'],
    ['an empty part id', '{"type":"setAppearance","appearance":{"hull":""}}'],
    ['a numeric part id', '{"type":"setAppearance","appearance":{"hull":7}}'],
    ['a null part id', '{"type":"setAppearance","appearance":{"hull":null}}'],
    [
      'a 41-character part id',
      JSON.stringify({ type: 'setAppearance', appearance: { hull: 'h'.repeat(41) } }),
    ],
    [
      'a 701-byte appearance',
      JSON.stringify({ type: 'setAppearance', appearance: APPEARANCE_701_BYTES }),
    ],
  ];

  it.each(invalidFrames)('rejects %s with bad_message', (_label, frame) => {
    expect(parseClientMessage(frame)).toStrictEqual({ ok: false, error: 'bad_message' });
  });
});

describe('memberAppearanceMessage (AC-8/AC-14)', () => {
  it('builds the frame with a defensive copy of the appearance', () => {
    const appearance = { hull: 'hull-obsidian', 'wing-left': 'wing-left-gold' };
    const message = memberAppearanceMessage('p1', appearance);

    expect(message).toStrictEqual({
      type: 'memberAppearance',
      playerId: 'p1',
      appearance: { hull: 'hull-obsidian', 'wing-left': 'wing-left-gold' },
    });
    if (message.type !== 'memberAppearance') {
      throw new Error('expected a memberAppearance message');
    }
    expect(message.appearance).not.toBe(appearance);

    appearance.hull = 'hull-gold';
    expect(message).toStrictEqual({
      type: 'memberAppearance',
      playerId: 'p1',
      appearance: { hull: 'hull-obsidian', 'wing-left': 'wing-left-gold' },
    });
  });

  it('encodes one pinned JSON frame and round-trips through JSON', () => {
    const encoded = encodeServerMessage(memberAppearanceMessage('p1', { hull: 'hull-obsidian' }));

    expect(encoded).toBe(
      '{"type":"memberAppearance","playerId":"p1","appearance":{"hull":"hull-obsidian"}}',
    );
    expect(JSON.parse(encoded)).toStrictEqual({
      type: 'memberAppearance',
      playerId: 'p1',
      appearance: { hull: 'hull-obsidian' },
    });
  });

  it('keeps the measured worst-case frame at 492 bytes (AC-14)', () => {
    const encoded = encodeServerMessage(memberAppearanceMessage('p1', LONGEST_APPEARANCE));

    expect(utf8Bytes(JSON.stringify(LONGEST_APPEARANCE))).toBe(435);
    expect(utf8Bytes(encoded)).toBe(492);
  });

  it('rejects an invalid playerId or appearance instead of encoding it', () => {
    expect(() => memberAppearanceMessage('', FULL_APPEARANCE)).toThrow(
      new TypeError('invalid memberAppearance payload'),
    );
    expect(() => memberAppearanceMessage(7 as unknown as string, FULL_APPEARANCE)).toThrow(
      new TypeError('invalid memberAppearance payload'),
    );
    expect(() => memberAppearanceMessage('p1', { hull: '' })).toThrow(
      new TypeError('invalid memberAppearance payload'),
    );
    expect(() => memberAppearanceMessage('p1', { laser: 'laser-bulwark-crimson' })).toThrow(
      new TypeError('invalid memberAppearance payload'),
    );
    expect(() => memberAppearanceMessage('p1', APPEARANCE_701_BYTES)).toThrow(
      new TypeError('invalid memberAppearance payload'),
    );
  });
});

describe('parseServerMessage — memberAppearance (AC-8/AC-9)', () => {
  it('decodes a pinned frame with a fresh copy of the record', () => {
    const text =
      '{"type":"memberAppearance","playerId":"p2","appearance":{"hull":"hull-dart-chrome","shot":"shot-orca-violet"}}';

    expect(parseServerMessage(text)).toStrictEqual({
      ok: true,
      message: {
        type: 'memberAppearance',
        playerId: 'p2',
        appearance: { hull: 'hull-dart-chrome', shot: 'shot-orca-violet' },
      },
    });
  });

  it('accepts an empty record (a member that unequipped everything)', () => {
    expect(
      parseServerMessage('{"type":"memberAppearance","playerId":"p2","appearance":{}}'),
    ).toStrictEqual({
      ok: true,
      message: { type: 'memberAppearance', playerId: 'p2', appearance: {} },
    });
  });

  const invalidFrames: ReadonlyArray<readonly [string, string]> = [
    ['a missing appearance', '{"type":"memberAppearance","playerId":"p2"}'],
    ['a null appearance', '{"type":"memberAppearance","playerId":"p2","appearance":null}'],
    ['an array appearance', '{"type":"memberAppearance","playerId":"p2","appearance":[]}'],
    ['a missing playerId', '{"type":"memberAppearance","appearance":{"hull":"hull-obsidian"}}'],
    ['an empty playerId', '{"type":"memberAppearance","playerId":"","appearance":{}}'],
    ['a numeric playerId', '{"type":"memberAppearance","playerId":7,"appearance":{}}'],
    [
      'an unknown slot key',
      '{"type":"memberAppearance","playerId":"p2","appearance":{"laser":"laser-bulwark-crimson"}}',
    ],
    [
      'an empty part id',
      '{"type":"memberAppearance","playerId":"p2","appearance":{"hull":""}}',
    ],
    [
      'a 41-character part id',
      JSON.stringify({
        type: 'memberAppearance',
        playerId: 'p2',
        appearance: { hull: 'h'.repeat(41) },
      }),
    ],
    [
      'a 701-byte appearance',
      JSON.stringify({
        type: 'memberAppearance',
        playerId: 'p2',
        appearance: APPEARANCE_701_BYTES,
      }),
    ],
  ];

  it.each(invalidFrames)('rejects %s with bad_message', (_label, frame) => {
    expect(parseServerMessage(frame)).toStrictEqual({ ok: false, error: 'bad_message' });
  });
});

describe('member appearance on placements (AC-7)', () => {
  it('decodes a memberJoined that carries an appearance with a fresh copy', () => {
    const text = JSON.stringify({
      type: 'memberJoined',
      member: {
        playerId: 'p3',
        name: 'Player 3',
        position: { x: 0, y: 24 },
        levelIndex: 1,
        gridSize: 4,
        styleId: 'crimson-alloy',
        removedIds: [],
        yawSteps: 0,
        pitchSteps: 0,
        appearance: { hull: 'hull-dart-chrome', shot: 'shot-orca-violet' },
      },
    });

    expect(parseServerMessage(text)).toStrictEqual({
      ok: true,
      message: {
        type: 'memberJoined',
        member: {
          playerId: 'p3',
          name: 'Player 3',
          position: { x: 0, y: 24 },
          levelIndex: 1,
          gridSize: 4,
          styleId: 'crimson-alloy',
          removedIds: [],
          yawSteps: 0,
          pitchSteps: 0,
          appearance: { hull: 'hull-dart-chrome', shot: 'shot-orca-violet' },
        },
      },
    });
  });

  it('keeps the field absent on a legacy member (the reducer defaults it to {})', () => {
    const parsed = parseServerMessage(
      '{"type":"memberJoined","member":{"playerId":"p2","name":"Player 2","position":{"x":30.902172888029035,"y":22.45174281092734},"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[],"yawSteps":0,"pitchSteps":0}}',
    );
    if (!parsed.ok || parsed.message.type !== 'memberJoined') {
      throw new Error('the pinned memberJoined frame must decode');
    }

    expect(parsed.message.member).toStrictEqual(P2);
    expect(parsed.message.member).not.toHaveProperty('appearance');
  });

  it('normalizes a malformed present appearance to {} on the member', () => {
    const parsed = parseServerMessage(
      '{"type":"memberJoined","member":{"playerId":"p2","name":"Player 2","position":{"x":30.902172888029035,"y":22.45174281092734},"levelIndex":0,"gridSize":3,"styleId":"obsidian-neon","removedIds":[],"yawSteps":0,"pitchSteps":0,"appearance":{"laser":"laser-bulwark-crimson"}}}',
    );
    if (!parsed.ok || parsed.message.type !== 'memberJoined') {
      throw new Error('a malformed appearance must not cost the member');
    }

    expect(parsed.message.member.appearance).toStrictEqual({});
  });

  it('decodes the appearance of every welcome roster entry', () => {
    const text = JSON.stringify({
      type: 'welcome',
      playerId: 'p1',
      name: 'Player 1',
      token: '0123456789abcdef0123456789abcdef',
      serverId: 1,
      maxUsers: 10,
      position: { x: 38.197186342054884, y: 0 },
      self: P1_CUBE,
      roster: [P1, P3],
      identity: { kind: 'guest', playerId: 'p1' },
    });
    const parsed = parseServerMessage(text);
    if (!parsed.ok || parsed.message.type !== 'welcome') {
      throw new Error('the pinned welcome frame must decode');
    }

    // A legacy roster entry keeps the optional field absent (the reducer fills `{}`); a
    // member that carries a valid record gets a fresh normalized copy.
    expect(parsed.message.roster[0]).not.toHaveProperty('appearance');
    expect(parsed.message.roster[1]!.appearance).toStrictEqual(FULL_APPEARANCE);
  });
});

describe('stateSync / levelAdvanced bytes are unchanged (AC-7/AC-14)', () => {
  it('keeps the stateSync frame byte-identical with no appearance field', () => {
    expect(
      encodeServerMessage(
        stateSyncMessage({
          playerId: 'p2',
          levelIndex: 1,
          gridSize: 4,
          styleId: 'crimson-alloy',
          removedIds: ['front:0:0', 'back:3:3'],
          yawSteps: 2,
          pitchSteps: -1,
        }),
      ),
    ).toBe(
      '{"type":"stateSync","playerId":"p2","levelIndex":1,"gridSize":4,"styleId":"crimson-alloy","removedIds":["front:0:0","back:3:3"],"yawSteps":2,"pitchSteps":-1}',
    );
  });

  it('keeps the levelAdvanced frame byte-identical with no appearance field', () => {
    expect(
      encodeServerMessage({
        type: 'levelAdvanced',
        playerId: 'p1',
        levelIndex: 3,
        gridSize: 7,
        styleId: 'violet-nebula',
        position: { x: 38.197186342054884, y: 0 },
        removedIds: [],
      }),
    ).toBe(
      '{"type":"levelAdvanced","playerId":"p1","levelIndex":3,"gridSize":7,"styleId":"violet-nebula","position":{"x":38.197186342054884,"y":0},"removedIds":[]}',
    );
  });
});

/**
 * Rewarded-ads protocol parity (feature `rewarded-ads-monetization`, AC-14/AC-15).
 *
 * Every fixture below is copied verbatim from `src/backend/src/game/protocol.test.ts`, and
 * the expectations are the backend's; both mirrors must accept/reject exactly the same
 * frames.
 */
const AD_CLAIM_ID = 'claim-1';

const AD_CLAIM_ID_64 = 'c'.repeat(AD_CLAIM_ID_MAX_LENGTH);

const AD_REWARD: AdReward = { lootboxes: 1, keys: 1, coins: 25 };

/** The pre-claim state: both nullable timestamps are `null`, `serverTime` is canonical. */
const AD_REWARD_STATE_FRESH: AdRewardState = {
  lastClaimedAt: null,
  nextAvailableAt: null,
  serverTime: '2026-11-28T12:00:00.000Z',
};

/** The post-claim state: the next claim becomes available exactly 24 h later. */
const AD_REWARD_STATE_CLAIMED: AdRewardState = {
  lastClaimedAt: '2026-11-28T12:00:00.000Z',
  nextAvailableAt: '2026-11-29T12:00:00.000Z',
  serverTime: '2026-11-28T12:00:00.000Z',
};

/** The exact fresh-success frame (parity fixture copied verbatim from the backend suite). */
const AD_REWARD_CLAIMED_TEXT =
  '{"type":"adRewardClaimed","claimId":"claim-1","reward":{"lootboxes":1,"keys":1,"coins":25},"adReward":{"lastClaimedAt":"2026-11-28T12:00:00.000Z","nextAvailableAt":"2026-11-29T12:00:00.000Z","serverTime":"2026-11-28T12:00:00.000Z"}}';

/** The exact latest-claim replay frame: same grant/state, later receipt time, no new grant. */
const AD_REWARD_CLAIMED_REPLAY_TEXT =
  '{"type":"adRewardClaimed","claimId":"claim-1","reward":{"lootboxes":1,"keys":1,"coins":25},"adReward":{"lastClaimedAt":"2026-11-28T12:00:00.000Z","nextAvailableAt":"2026-11-29T12:00:00.000Z","serverTime":"2026-11-28T12:00:05.000Z"}}';

describe('ad claim bounds mirrored from the backend (AC-14)', () => {
  it('pins the claim-id length and the exactly-24-hour cooldown', () => {
    expect(AD_CLAIM_ID_MAX_LENGTH).toBe(64);
    expect(AD_REWARD_COOLDOWN_MS).toBe(86_400_000);
    expect(AD_REWARD_COOLDOWN_MS).toBe(24 * 60 * 60 * 1000);
  });

  it('accepts the 1- and 64-character boundaries', () => {
    expect(isValidClaimId('a')).toBe(true);
    expect(isValidClaimId(AD_CLAIM_ID_64)).toBe(true);
  });

  it('rejects the 0- and 65-character boundaries and every non-string', () => {
    expect(isValidClaimId('')).toBe(false);
    expect(isValidClaimId('c'.repeat(65))).toBe(false);
    expect(isValidClaimId(undefined)).toBe(false);
    expect(isValidClaimId(null)).toBe(false);
    expect(isValidClaimId(7)).toBe(false);
    expect(isValidClaimId(true)).toBe(false);
    expect(isValidClaimId(['abc'])).toBe(false);
    expect(isValidClaimId({ claimId: 'abc' })).toBe(false);
  });
});

describe('parseClientMessage — claimAdReward (AC-14, backend parity)', () => {
  it('decodes a one-character claim id (lower boundary)', () => {
    expect(parseClientMessage('{"type":"claimAdReward","claimId":"a"}')).toEqual({
      ok: true,
      message: { type: 'claimAdReward', claimId: 'a' },
    });
  });

  it('decodes a 64-character claim id (upper boundary)', () => {
    expect(
      parseClientMessage(JSON.stringify({ type: 'claimAdReward', claimId: AD_CLAIM_ID_64 })),
    ).toEqual({
      ok: true,
      message: { type: 'claimAdReward', claimId: AD_CLAIM_ID_64 },
    });
  });

  it('decodes an opaque mixed-character claim id and drops unknown extra fields', () => {
    expect(
      parseClientMessage(
        '{"type":"claimAdReward","claimId":"claim-2026-11-29T12:00:00.000Z_AbC-123","reward":{"coins":9999}}',
      ),
    ).toEqual({
      ok: true,
      message: { type: 'claimAdReward', claimId: 'claim-2026-11-29T12:00:00.000Z_AbC-123' },
    });
  });

  it.each([
    ['a missing claimId', '{"type":"claimAdReward"}'],
    ['an empty claimId', '{"type":"claimAdReward","claimId":""}'],
    ['a 65-character claimId', JSON.stringify({ type: 'claimAdReward', claimId: 'c'.repeat(65) })],
    ['a null claimId', '{"type":"claimAdReward","claimId":null}'],
    ['a numeric claimId', '{"type":"claimAdReward","claimId":7}'],
    ['a boolean claimId', '{"type":"claimAdReward","claimId":true}'],
    ['an object claimId', '{"type":"claimAdReward","claimId":{"claimId":"abc"}}'],
    ['an array claimId', '{"type":"claimAdReward","claimId":["abc"]}'],
  ])('rejects %s with bad_message', (_label, text) => {
    expect(parseClientMessage(text)).toEqual({ ok: false, error: 'bad_message' });
  });

  it('builds the exact client claim frame and encodes it as one JSON frame', () => {
    expect(claimAdRewardMessage('claim-1')).toStrictEqual({
      type: 'claimAdReward',
      claimId: 'claim-1',
    });
    expect(encodeClientMessage(claimAdRewardMessage(AD_CLAIM_ID_64))).toBe(
      `{"type":"claimAdReward","claimId":"${AD_CLAIM_ID_64}"}`,
    );
  });

  it('rejects an empty or 65-character claim id instead of encoding it', () => {
    expect(() => claimAdRewardMessage('')).toThrow(
      new TypeError('invalid claimAdReward payload'),
    );
    expect(() => claimAdRewardMessage('c'.repeat(65))).toThrow(
      new TypeError('invalid claimAdReward payload'),
    );
  });
});

describe('parseServerMessage — adRewardClaimed (AC-14/AC-16/AC-18)', () => {
  it('decodes the exact fresh-success frame', () => {
    expect(parseServerMessage(AD_REWARD_CLAIMED_TEXT)).toEqual({
      ok: true,
      message: {
        type: 'adRewardClaimed',
        claimId: 'claim-1',
        reward: { lootboxes: 1, keys: 1, coins: 25 },
        adReward: AD_REWARD_STATE_CLAIMED,
      },
    });
  });

  it('decodes the exact latest-claim replay frame to the same shape with a later serverTime', () => {
    expect(parseServerMessage(AD_REWARD_CLAIMED_REPLAY_TEXT)).toEqual({
      ok: true,
      message: {
        type: 'adRewardClaimed',
        claimId: 'claim-1',
        reward: { lootboxes: 1, keys: 1, coins: 25 },
        adReward: { ...AD_REWARD_STATE_CLAIMED, serverTime: '2026-11-28T12:00:05.000Z' },
      },
    });
  });

  it('returns fresh copies and drops unknown extra fields', () => {
    const input = {
      type: 'adRewardClaimed',
      claimId: 'claim-1',
      reward: { ...AD_REWARD },
      adReward: { ...AD_REWARD_STATE_CLAIMED },
      claimLedger: [{ claimId: 'claim-1' }],
    };
    const result = parseServerMessage(JSON.stringify(input));
    if (!result.ok || result.message.type !== 'adRewardClaimed') {
      throw new Error('the pinned adRewardClaimed frame must decode');
    }

    expect(result.message).toStrictEqual({
      type: 'adRewardClaimed',
      claimId: 'claim-1',
      reward: { lootboxes: 1, keys: 1, coins: 25 },
      adReward: AD_REWARD_STATE_CLAIMED,
    });
    expect(result.message.reward).not.toBe(input.reward);
    expect(result.message.adReward).not.toBe(input.adReward);

    input.reward.coins = 9_999;
    input.adReward.serverTime = '2026-01-01T00:00:00.000Z';
    expect(result.message.reward).toStrictEqual({ lootboxes: 1, keys: 1, coins: 25 });
    expect(result.message.adReward).toStrictEqual(AD_REWARD_STATE_CLAIMED);
  });

  it.each([
    ['a missing claimId', { type: 'adRewardClaimed', reward: AD_REWARD, adReward: AD_REWARD_STATE_CLAIMED }],
    ['an empty claimId', { type: 'adRewardClaimed', claimId: '', reward: AD_REWARD, adReward: AD_REWARD_STATE_CLAIMED }],
    ['a 65-character claimId', { type: 'adRewardClaimed', claimId: 'c'.repeat(65), reward: AD_REWARD, adReward: AD_REWARD_STATE_CLAIMED }],
    ['a missing reward', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, adReward: AD_REWARD_STATE_CLAIMED }],
    ['negative lootboxes', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: { lootboxes: -1, keys: 1, coins: 25 }, adReward: AD_REWARD_STATE_CLAIMED }],
    ['fractional keys', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: { lootboxes: 1, keys: 1.5, coins: 25 }, adReward: AD_REWARD_STATE_CLAIMED }],
    ['negative coins', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: { lootboxes: 1, keys: 1, coins: -1 }, adReward: AD_REWARD_STATE_CLAIMED }],
    ['a string coin total', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: { lootboxes: 1, keys: 1, coins: '25' }, adReward: AD_REWARD_STATE_CLAIMED }],
    ['a missing adReward', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: AD_REWARD }],
    ['a null adReward', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: AD_REWARD, adReward: null }],
    ['a non-ISO lastClaimedAt', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: AD_REWARD, adReward: { ...AD_REWARD_STATE_CLAIMED, lastClaimedAt: '11/28/2026' } }],
    ['a date-only nextAvailableAt', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: AD_REWARD, adReward: { ...AD_REWARD_STATE_CLAIMED, nextAvailableAt: '2026-11-29' } }],
    ['a non-canonical offset serverTime', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: AD_REWARD, adReward: { ...AD_REWARD_STATE_CLAIMED, serverTime: '2026-11-28T12:00:00+01:00' } }],
    ['a null serverTime', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: AD_REWARD, adReward: { ...AD_REWARD_STATE_CLAIMED, serverTime: null } }],
    ['a string reward', { type: 'adRewardClaimed', claimId: AD_CLAIM_ID, reward: 'reward', adReward: AD_REWARD_STATE_CLAIMED }],
  ])('rejects %s with bad_message', (_label, payload) => {
    expect(parseServerMessage(JSON.stringify(payload))).toEqual({
      ok: false,
      error: 'bad_message',
    });
  });
});

describe('parseAdReward — reward bounds (AC-14, backend parity)', () => {
  it('accepts the approved grant and the zero bounds', () => {
    expect(parseAdReward({ lootboxes: 1, keys: 1, coins: 25 })).toStrictEqual({
      lootboxes: 1,
      keys: 1,
      coins: 25,
    });
    expect(parseAdReward({ lootboxes: 0, keys: 0, coins: 0 })).toStrictEqual({
      lootboxes: 0,
      keys: 0,
      coins: 0,
    });
  });

  it('accepts a fractional finite coin total and drops unknown extra fields', () => {
    expect(parseAdReward({ lootboxes: 2, keys: 0, coins: 0.5, claimId: 'claim-1' })).toStrictEqual({
      lootboxes: 2,
      keys: 0,
      coins: 0.5,
    });
  });

  it.each([
    ['negative lootboxes', { lootboxes: -1, keys: 1, coins: 25 }],
    ['fractional lootboxes', { lootboxes: 1.5, keys: 1, coins: 25 }],
    ['string lootboxes', { lootboxes: '1', keys: 1, coins: 25 }],
    ['negative keys', { lootboxes: 1, keys: -1, coins: 25 }],
    ['fractional keys', { lootboxes: 1, keys: 0.5, coins: 25 }],
    ['negative coins', { lootboxes: 1, keys: 1, coins: -0.01 }],
    ['NaN coins', { lootboxes: 1, keys: 1, coins: Number.NaN }],
    ['infinite coins', { lootboxes: 1, keys: 1, coins: Number.POSITIVE_INFINITY }],
    ['missing coins', { lootboxes: 1, keys: 1 }],
    ['empty reward', {}],
  ])('rejects %s', (_label, payload) => {
    expect(parseAdReward(payload)).toBeNull();
  });

  it.each([
    ['null', null],
    ['an array', [1, 1, 25]],
    ['a number', 25],
    ['a string', 'reward'],
  ])('rejects a non-object reward (%s)', (_label, payload) => {
    expect(parseAdReward(payload)).toBeNull();
  });
});

describe('parseAdRewardState — canonical ISO-8601 UTC (AC-14, backend parity)', () => {
  it('accepts the pre-claim null state and the post-claim canonical state', () => {
    expect(parseAdRewardState(AD_REWARD_STATE_FRESH)).toStrictEqual(AD_REWARD_STATE_FRESH);
    expect(parseAdRewardState(AD_REWARD_STATE_CLAIMED)).toStrictEqual(AD_REWARD_STATE_CLAIMED);
  });

  it('accepts millisecond and zero-epoch canonical timestamps', () => {
    expect(
      parseAdRewardState({
        lastClaimedAt: '2023-11-14T22:13:20.123Z',
        nextAvailableAt: '1970-01-01T00:00:00.000Z',
        serverTime: '2023-11-14T22:13:20.123Z',
      }),
    ).toStrictEqual({
      lastClaimedAt: '2023-11-14T22:13:20.123Z',
      nextAvailableAt: '1970-01-01T00:00:00.000Z',
      serverTime: '2023-11-14T22:13:20.123Z',
    });
  });

  it('drops unknown extra fields', () => {
    expect(
      parseAdRewardState({
        lastClaimedAt: null,
        nextAvailableAt: null,
        serverTime: '2026-11-28T12:00:00.000Z',
        lastClaimId: 'claim-1',
      }),
    ).toStrictEqual(AD_REWARD_STATE_FRESH);
  });

  it.each([
    ['a locale date', { lastClaimedAt: '11/28/2026', nextAvailableAt: null, serverTime: '2026-11-28T12:00:00.000Z' }],
    ['a date-only lastClaimedAt', { lastClaimedAt: '2026-11-28', nextAvailableAt: null, serverTime: '2026-11-28T12:00:00.000Z' }],
    ['a non-canonical offset', { lastClaimedAt: '2026-11-28T12:00:00+01:00', nextAvailableAt: null, serverTime: '2026-11-28T12:00:00.000Z' }],
    ['an overflowing date', { lastClaimedAt: '2026-02-30T00:00:00.000Z', nextAvailableAt: null, serverTime: '2026-11-28T12:00:00.000Z' }],
    ['a numeric lastClaimedAt', { lastClaimedAt: 0, nextAvailableAt: null, serverTime: '2026-11-28T12:00:00.000Z' }],
    ['a date-only nextAvailableAt', { lastClaimedAt: null, nextAvailableAt: '2026-11-29', serverTime: '2026-11-28T12:00:00.000Z' }],
    ['a missing serverTime', { lastClaimedAt: null, nextAvailableAt: null }],
    ['a null serverTime', { lastClaimedAt: null, nextAvailableAt: null, serverTime: null }],
    ['a numeric serverTime', { lastClaimedAt: null, nextAvailableAt: null, serverTime: 123 }],
    ['a non-canonical serverTime', { lastClaimedAt: null, nextAvailableAt: null, serverTime: '2026-11-28T12:00:00+01:00' }],
    ['an empty serverTime', { lastClaimedAt: null, nextAvailableAt: null, serverTime: '' }],
    ['a missing lastClaimedAt', { nextAvailableAt: null, serverTime: '2026-11-28T12:00:00.000Z' }],
  ])('rejects %s', (_label, payload) => {
    expect(parseAdRewardState(payload)).toBeNull();
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', '2026-11-28T12:00:00.000Z'],
  ])('rejects a non-object state (%s)', (_label, payload) => {
    expect(parseAdRewardState(payload)).toBeNull();
  });
});

describe('adRewardState / adRewardClaimedMessage (AC-14, backend parity)', () => {
  it('builds the pre-claim state from a null last claim', () => {
    expect(adRewardState(null, Date.parse('2026-11-28T12:00:00.000Z'))).toStrictEqual(
      AD_REWARD_STATE_FRESH,
    );
  });

  it('builds nextAvailableAt exactly 24 h after the last claim', () => {
    const lastClaimedAtMs = Date.parse('2026-11-28T12:00:00.000Z');
    const state = adRewardState(lastClaimedAtMs, lastClaimedAtMs + 1_001);

    expect(state).toStrictEqual({
      lastClaimedAt: '2026-11-28T12:00:00.000Z',
      nextAvailableAt: '2026-11-29T12:00:00.000Z',
      serverTime: '2026-11-28T12:00:01.001Z',
    });
    expect(Date.parse(state.nextAvailableAt as string) - Date.parse(state.lastClaimedAt as string)).toBe(
      AD_REWARD_COOLDOWN_MS,
    );
  });

  it('keeps millisecond precision in both timestamps', () => {
    expect(adRewardState(1_700_000_000_123, 1_700_000_000_123)).toStrictEqual({
      lastClaimedAt: '2023-11-14T22:13:20.123Z',
      nextAvailableAt: '2023-11-15T22:13:20.123Z',
      serverTime: '2023-11-14T22:13:20.123Z',
    });
  });

  it('builds the exact success frame and encodes the backend fixture byte-for-byte', () => {
    const message = adRewardClaimedMessage({
      claimId: AD_CLAIM_ID,
      reward: AD_REWARD,
      adReward: AD_REWARD_STATE_CLAIMED,
    });

    expect(message).toStrictEqual({
      type: 'adRewardClaimed',
      claimId: 'claim-1',
      reward: { lootboxes: 1, keys: 1, coins: 25 },
      adReward: AD_REWARD_STATE_CLAIMED,
    });
    expect(encodeServerMessage(message)).toBe(AD_REWARD_CLAIMED_TEXT);
    expect(
      encodeServerMessage(
        adRewardClaimedMessage({
          claimId: AD_CLAIM_ID,
          reward: AD_REWARD,
          adReward: { ...AD_REWARD_STATE_CLAIMED, serverTime: '2026-11-28T12:00:05.000Z' },
        }),
      ),
    ).toBe(AD_REWARD_CLAIMED_REPLAY_TEXT);
  });

  it('copies the reward and the state so later mutations cannot leak in', () => {
    const reward = { ...AD_REWARD };
    const state = { ...AD_REWARD_STATE_CLAIMED };
    const message = adRewardClaimedMessage({ claimId: AD_CLAIM_ID, reward, adReward: state });

    reward.coins = 9_999;
    state.lastClaimedAt = '2026-01-01T00:00:00.000Z';

    expect(message).toStrictEqual({
      type: 'adRewardClaimed',
      claimId: 'claim-1',
      reward: { lootboxes: 1, keys: 1, coins: 25 },
      adReward: AD_REWARD_STATE_CLAIMED,
    });
  });

  it.each([
    ['an empty claim id', { claimId: '', reward: AD_REWARD, adReward: AD_REWARD_STATE_CLAIMED }],
    ['a 65-character claim id', { claimId: 'c'.repeat(65), reward: AD_REWARD, adReward: AD_REWARD_STATE_CLAIMED }],
    ['negative lootboxes', { claimId: AD_CLAIM_ID, reward: { lootboxes: -1, keys: 1, coins: 25 }, adReward: AD_REWARD_STATE_CLAIMED }],
    ['fractional keys', { claimId: AD_CLAIM_ID, reward: { lootboxes: 1, keys: 0.5, coins: 25 }, adReward: AD_REWARD_STATE_CLAIMED }],
    ['infinite coins', { claimId: AD_CLAIM_ID, reward: { lootboxes: 1, keys: 1, coins: Number.POSITIVE_INFINITY }, adReward: AD_REWARD_STATE_CLAIMED }],
    ['a non-ISO lastClaimedAt', { claimId: AD_CLAIM_ID, reward: AD_REWARD, adReward: { ...AD_REWARD_STATE_CLAIMED, lastClaimedAt: '11/28/2026' } }],
    ['a date-only serverTime', { claimId: AD_CLAIM_ID, reward: AD_REWARD, adReward: { ...AD_REWARD_STATE_CLAIMED, serverTime: '2026-11-28' } }],
  ])('throws TypeError for %s instead of encoding it', (_label, payload) => {
    expect(() => adRewardClaimedMessage(payload as AdRewardClaimed)).toThrow(
      new TypeError('invalid adRewardClaimed payload'),
    );
  });
});

describe('copyAdReward / copyAdRewardState (AC-14, backend parity)', () => {
  it('returns equal fresh objects and does not alias the source', () => {
    const state = { ...AD_REWARD_STATE_CLAIMED };
    const reward = { ...AD_REWARD };
    const stateCopy = copyAdRewardState(state);
    const rewardCopy = copyAdReward(reward);

    expect(stateCopy).toStrictEqual(AD_REWARD_STATE_CLAIMED);
    expect(rewardCopy).toStrictEqual({ lootboxes: 1, keys: 1, coins: 25 });
    expect(stateCopy).not.toBe(state);
    expect(rewardCopy).not.toBe(reward);

    state.serverTime = '2026-01-01T00:00:00.000Z';
    reward.coins = 9_999;

    expect(stateCopy).toStrictEqual(AD_REWARD_STATE_CLAIMED);
    expect(rewardCopy).toStrictEqual({ lootboxes: 1, keys: 1, coins: 25 });
  });
});

describe('placement adReward field (AC-15, backend parity)', () => {
  it('decodes an account welcome with adReward as a fresh copy', () => {
    const frame = {
      type: 'welcome',
      ...PLACEMENT,
      identity: { kind: 'account', accountId: 'acc-1', username: 'alice' },
      adReward: { ...AD_REWARD_STATE_CLAIMED },
    };
    const result = parseServerMessage(JSON.stringify(frame));
    if (!result.ok || result.message.type !== 'welcome') {
      throw new Error('expected an account welcome with adReward to decode');
    }

    expect(result.message.adReward).toStrictEqual(AD_REWARD_STATE_CLAIMED);
    expect(result.message.adReward).not.toBe(frame.adReward);

    frame.adReward.serverTime = '2026-01-01T00:00:00.000Z';
    expect(result.message.adReward).toStrictEqual(AD_REWARD_STATE_CLAIMED);
  });

  it('decodes a worldEntered mover with the pre-claim adReward', () => {
    const result = parseServerMessage(
      JSON.stringify({
        type: 'worldEntered',
        ...PLACEMENT,
        identity: { kind: 'account', accountId: 'acc-1', username: 'alice' },
        adReward: AD_REWARD_STATE_FRESH,
      }),
    );
    if (!result.ok || result.message.type !== 'worldEntered') {
      throw new Error('expected a worldEntered with adReward to decode');
    }

    expect(result.message.adReward).toStrictEqual({
      lastClaimedAt: null,
      nextAvailableAt: null,
      serverTime: '2026-11-28T12:00:00.000Z',
    });
    expect(result.message.identity).toStrictEqual({
      kind: 'account',
      accountId: 'acc-1',
      username: 'alice',
    });
  });

  it('omits adReward for a legacy guest or flag-off placement', () => {
    const result = parseServerMessage(WELCOME_TEXT);
    if (!result.ok || result.message.type !== 'welcome') {
      throw new Error('the pinned legacy welcome frame must decode');
    }
    expect(result.message).not.toHaveProperty('adReward');
  });

  it.each([
    ['a null adReward', null],
    ['a string adReward', 'fresh'],
    ['an array adReward', []],
    ['a missing serverTime', { lastClaimedAt: null, nextAvailableAt: null }],
    ['a non-ISO lastClaimedAt', { lastClaimedAt: '11/28/2026', nextAvailableAt: null, serverTime: '2026-11-28T12:00:00.000Z' }],
    ['a date-only nextAvailableAt', { lastClaimedAt: null, nextAvailableAt: '2026-11-29', serverTime: '2026-11-28T12:00:00.000Z' }],
    ['a non-canonical serverTime', { lastClaimedAt: null, nextAvailableAt: null, serverTime: '2026-11-28T12:00:00+01:00' }],
    ['a null serverTime', { lastClaimedAt: null, nextAvailableAt: null, serverTime: null }],
  ])('rejects a placement with %s', (_label, adReward) => {
    expect(
      parseServerMessage(JSON.stringify({ type: 'welcome', ...PLACEMENT, adReward })),
    ).toEqual({ ok: false, error: 'bad_message' });
    expect(
      parseServerMessage(JSON.stringify({ type: 'worldEntered', ...PLACEMENT, adReward })),
    ).toEqual({ ok: false, error: 'bad_message' });
  });
});

describe('ErrorCode rewarded ads (AC-14, backend parity)', () => {
  it('decodes the closed ad error codes', () => {
    expect(parseServerMessage('{"type":"error","code":"ad_cooldown"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'ad_cooldown' },
    });
    expect(parseServerMessage('{"type":"error","code":"ad_unavailable"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'ad_unavailable' },
    });
  });

  it('still decodes the existing auth, rate and message codes', () => {
    expect(parseServerMessage('{"type":"error","code":"not_authenticated"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'not_authenticated' },
    });
    expect(parseServerMessage('{"type":"error","code":"rate_limited"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'rate_limited' },
    });
    expect(parseServerMessage('{"type":"error","code":"bad_message"}')).toEqual({
      ok: true,
      message: { type: 'error', code: 'bad_message' },
    });
  });
});

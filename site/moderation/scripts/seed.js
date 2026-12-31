import { DAY, MINUTE } from './rules.js'

const HOUR = 60 * MINUTE
export const VERSION = 3

/** Every person, message and case is invented. Times are relative, so the demo always looks current. */
export function seed(now = Date.now()) {
  const ago = time => now - time
  const person = (id, name, role, joinedDays, more = {}) => ({
    id, name, role, joinedAt: ago(joinedDays * DAY), gameName: name, discord: name.toLowerCase().replace(/\W/g, ''),
    kickedUntil: null, eventsMuted: false, discordRoles: [], ...more,
  })
  const text = (id, body, time) => ({ id, type: 'text', text: body, createdAt: ago(time) })
  const capture = (id, name, lines, time) => ({ id, type: 'picture', name, lines, createdAt: ago(time) })
  const ban = (id, number, userId, byId, category, reason, time, days, evidence, more = {}) => ({
    id, number, userId, byId, category, reason, createdAt: ago(time), until: days === null ? null : ago(time) + days * DAY,
    reversedAt: null, reversedById: null, reverseReason: null, evidence, ...more,
  })
  const mute = (id, number, userId, byId, reason, time, length, evidence, more = {}) => ({
    id, number, userId, byId, reason, createdAt: ago(time), until: ago(time) + length, reversedAt: null, reversedById: null, reverseReason: null, evidence, ...more,
  })
  const appeal = (id, number, banId, userId, time, status, statement, more = {}) => ({
    id, number, banId, userId, createdAt: ago(time), status, statement, pictures: [], assigneeId: null, entries: [], decision: null, ...more,
  })
  const entry = (id, kind, byId, time, body) => ({ id, kind, byId, text: body, createdAt: ago(time) })
  const report = (id, number, type, userId, time, status, body, involved = '', pictures = []) => ({
    id, number, type, userId, createdAt: ago(time), status, text: body, involved, pictures,
  })
  const message = (id, userId, channelId, time, body) => ({ id, userId, channelId, text: body, createdAt: ago(time) })
  const rule = (id, name, trigger, enabled, actions, more = {}) => ({ id, name, trigger, enabled, actions, exemptChannels: [], exemptRoles: [], timeoutSeconds: 600, ...more })
  const violation = (id, userId, channelId, time, ruleName, trigger, matched, body, actions, scores) => ({
    id, userId, channelId, createdAt: ago(time), rule: ruleName, trigger, matched, text: body, actions, scores,
  })
  const audit = (id, time, actorId, action, target, reason = '') => ({ id, createdAt: ago(time), actorId, action, target, reason })
  const command = (id, trigger, alias, type, description, response, more = {}) => ({
    id, trigger, alias, type, description, response, targetId: null, allowedId: null, color: '', cooldown: 0,
    enabled: true, needsText: false, toDiscord: false, ...more,
  })

  return {
    version: VERSION,
    counters: { ban: 1048, mute: 516, appeal: 215, report: 731 },
    settings: {
      spamLimit: 6, spamSeconds: 10, logChannel: 'mod-log', eventsMuted: false,
      ai: { enabled: true, mode: 'shadow', thresholds: {}, nameThresholds: {} },
      voice: { enabled: true, lobby: 'Join to create', category: 'Voice rooms', template: "{user}'s channel" },
    },
    users: [
      person('u01', 'OvercastIda', 'owner', 410),
      person('u02', 'RustyAlmanac', 'admin', 388),
      person('u03', 'PaperLantern', 'moderator', 251),
      person('u04', 'MoleMinerMo', 'moderator', 190),
      person('u05', 'DustyHarlan', 'player', 173),
      person('u06', 'CranberryJoe', 'player', 160, { discordRoles: ['Trader'], gameName: 'xCranJoex' }),
      person('u07', 'VaultKettle', 'player', 142),
      person('u08', 'ToasterOracle', 'player', 121, { discord: null }),
      person('u09', 'BrahminBaron', 'player', 98),
      person('u10', 'LeakyCanteen', 'player', 87),
      person('u11', 'NukaNapkin', 'player', 80, { gameName: null }),
      person('u12', 'FogCrawlerFran', 'player', 66),
      person('u13', 'CapsGoblin', 'player', 12, { discord: null }),
      person('u14', 'SirMoleRat', 'player', 54),
      person('u15', 'TinfoilTed', 'player', 41),
      person('u16', 'GhoulishGary', 'player', 133),
      person('u17', 'MothmanMaeve', 'player', 29, { eventsMuted: true }),
      person('u18', 'WhitespringWes', 'player', 6),
    ],
    channels: [
      { id: 'c1', name: 'Global', color: '#e6c84f', order: 1, parentId: null, toDiscord: true, discordName: 'game-global', emojis: true, gifs: false, archived: false },
      { id: 'c2', name: 'Trade', color: '#5fc27e', order: 2, parentId: null, toDiscord: true, discordName: 'game-trade', emojis: true, gifs: false, archived: false },
      { id: 'c3', name: 'Plans', color: '#8fd6a4', order: 1, parentId: 'c2', toDiscord: false, discordName: '', emojis: true, gifs: false, archived: false },
      { id: 'c4', name: 'Event', color: '#e08a4a', order: 3, parentId: null, toDiscord: true, discordName: 'game-events', emojis: true, gifs: false, archived: false },
      { id: 'c5', name: 'Help', color: '#6db4e8', order: 4, parentId: null, toDiscord: false, discordName: '', emojis: true, gifs: true, archived: false },
    ],
    messages: [
      message('m01', 'u07', 'c1', 31 * MINUTE, 'Anyone else stuck on the loading screen after the Whitespring?'),
      message('m02', 'u05', 'c1', 30 * MINUTE, 'Yes. Leaving the team first fixed it for me.'),
      message('m03', 'u06', 'c2', 27 * MINUTE, 'Selling bulk cranberries, 5 each. My camp is east of Flatwoods.'),
      message('m04', 'u17', 'c4', 24 * MINUTE, 'Radiation Rumble starts in five minutes, two more people would help.'),
      message('m05', 'u18', 'c5', 22 * MINUTE, 'How do I reply to a whisper?'),
      message('m06', 'u03', 'c5', 21 * MINUTE, 'Type /r and then your answer.'),
      message('m07', 'u08', 'c1', 17 * MINUTE, 'My toaster says the scorchbeast queen is up again.'),
      message('m08', 'u12', 'c1', 15 * MINUTE, 'Your toaster has been right twice this week, so I am going.'),
      message('m09', 'u06', 'c3', 11 * MINUTE, 'Looking for the plan for the brick fireplace.'),
      message('m10', 'u18', 'c2', 9 * MINUTE, 'I have a spare one. Paying in stimpaks is fine.'),
      message('m11', 'u05', 'c4', 6 * MINUTE, 'Thanks for the event, everyone.'),
      message('m12', 'u07', 'c1', 3 * MINUTE, 'Good night, wastelanders.'),
    ],
    bans: [
      ban('b1', 1047, 'u13', 'u03', 'Spam', 'Advertised a site that sells caps for real money, after two warnings.', 2 * DAY, null, [
        capture('e1', 'trade-channel.png', [['c2', 'CapsGoblin', 'CHEAP CAPS fast delivery >> caps-market.example'], ['c2', 'CranberryJoe', 'Not again.'], ['c2', 'CapsGoblin', 'CHEAP CAPS fast delivery >> caps-market.example']], 2 * DAY),
        text('e2', 'Same link posted 14 times in 20 minutes, in Trade and Plans.', 2 * DAY),
      ]),
      ban('b2', 1046, 'u14', 'u02', 'Harassment', 'Followed another player through three channels with insults.', 4 * DAY, 30, [
        text('e3', '[Global] SirMoleRat: go back to the vault you crawled out of\n[Trade] SirMoleRat: nobody buy from this clown\n[Help] SirMoleRat: ask someone who cares', 4 * DAY),
      ]),
      ban('b3', 1045, 'u15', 'u04', 'Hate speech', 'Posted a slur in the Global channel.', 6 * DAY, 30, [text('e4', 'Message removed. The original text is in the audit log of that day.', 6 * DAY)]),
      ban('b4', 1041, 'u12', 'u02', 'Threats', 'Told a new player that they would find out where they live.', 19 * DAY, 26, [
        capture('e5', 'whisper.png', [['c1', 'FogCrawlerFran', 'I will find out where you live'], ['c1', 'FogCrawlerFran', 'and I will take your fireplace']], 19 * DAY),
      ], { reversedAt: ago(9 * DAY), reversedById: 'u01', reverseReason: 'Appeal #212 accepted' }),
      ban('b5', 1038, 'u16', 'u03', 'Cheating', 'Sold duplicated items and explained the method in chat.', 34 * DAY, null, [
        text('e6', '[Trade] GhoulishGary: dm me and I show you how to double any item', 34 * DAY),
        capture('e7', 'vendor.png', [['c2', 'GhoulishGary', '400 of the same rare plan, all prices open'], ['c2', 'DustyHarlan', 'How do you have 400 of these?']], 34 * DAY),
      ]),
      ban('b6', 1032, 'u10', 'u04', 'Adult content', 'Posted explicit text in the Help channel.', 45 * DAY, 7, [text('e8', 'Two messages removed by the word filter, one by hand.', 45 * DAY)]),
    ],
    mutes: [
      mute('t1', 515, 'u09', 'u04', 'Kept posting in capitals after a warning.', 19 * HOUR, 24 * HOUR, [
        capture('e11', 'global-channel.png', [['c1', 'BrahminBaron', 'WHO WANTS TO SEE MY BRAHMIN'], ['c1', 'MoleMinerMo', 'Please turn off the capitals.'], ['c1', 'BrahminBaron', 'NO']], 19 * HOUR),
        text('e12', '[Trade] BrahminBaron: BRAHMIN FOR SALE\n[Trade] BrahminBaron: BEST BRAHMIN\n[Help] BrahminBaron: NOBODY HELPS ME', 19 * HOUR),
      ]),
      mute('t2', 514, 'u13', null, 'Broke the rule "Caps sellers"', 2 * DAY + 5 * MINUTE, 10 * MINUTE, [text('e13', '[Trade] CapsGoblin: CHEAP CAPS fast delivery >> caps-market.example', 2 * DAY)]),
      mute('t3', 511, 'u14', 'u03', 'Insulted another player.', 5 * DAY, 6 * HOUR, [
        capture('e14', 'trade-insult.png', [['c2', 'SirMoleRat', 'nobody buy from this clown'], ['c2', 'MothmanMaeve', 'Leave them alone.']], 5 * DAY),
      ]),
      mute('t4', 503, 'u08', 'u03', 'Repeated the same message in Help.', 16 * DAY, 24 * HOUR, [text('e15', '[Help] ToasterOracle: The toaster knows. (nine times)', 16 * DAY)],
        { reversedAt: ago(16 * DAY - HOUR), reversedById: 'u02', reverseReason: 'The mod sent the message again by mistake. See report #719.' }),
    ],
    appeals: [
      appeal('a1', 214, 'b1', 'u13', 9 * HOUR, 'open', 'My account was taken over. I had the same password on another site. I changed it yesterday and turned on two-step sign-in. I never sold caps and I would like to come back to the trade channel.'),
      appeal('a2', 213, 'b2', 'u14', 2 * DAY, 'waiting', 'It was an argument between two people and only I was banned. Thirty days is too long for that.', {
        assigneeId: 'u01',
        entries: [
          entry('n1', 'note', 'u02', 47 * HOUR, 'The other player had asked them twice to stop. I kept the full log.'),
          entry('n2', 'message', 'u01', 26 * HOUR, 'Thank you for writing. The other player asked you to stop two times. Why did you continue in the other channels?'),
        ],
      }),
      appeal('a3', 212, 'b4', 'u12', 11 * DAY, 'accepted', 'The person I wrote to is my brother. We play in the same room and the joke was about a fireplace in his camp. He can confirm it.', {
        assigneeId: 'u01',
        entries: [entry('n3', 'message', 'u01', 10 * DAY, 'Can your brother write to us from his account?'), entry('n4', 'message', 'u12', 10 * DAY - 2 * HOUR, 'He just sent you a report with the same story.'), entry('n5', 'note', 'u01', 9 * DAY, 'Confirmed by report #722.')],
        decision: { byId: 'u01', createdAt: ago(9 * DAY), reason: 'Your brother confirmed the story. The ban is removed. Please keep jokes like this out of public channels.', until: null, retryAt: null },
      }),
      appeal('a4', 209, 'b5', 'u16', 20 * DAY, 'denied', 'Everybody does it and I only explained it. Please unban me.', {
        assigneeId: 'u02',
        decision: { byId: 'u02', createdAt: ago(18 * DAY), reason: 'You explained how to copy items and sold the copies. The ban stays. You can appeal again after 30 days.', until: null, retryAt: ago(18 * DAY) + 30 * DAY },
      }),
    ],
    reports: [
      report('r1', 730, 'player', 'u07', 40 * MINUTE, 'open', 'WhitespringWes keeps asking people for their account names in whispers. He says that it is for a giveaway.', '@WhitespringWes', [capture('p1', 'whispers.png', [['c5', 'WhitespringWes', 'Send me your account name for the giveaway'], ['c5', 'VaultKettle', 'Which giveaway?'], ['c5', 'WhitespringWes', 'The big one']], 40 * MINUTE)]),
      report('r2', 729, 'player', 'u05', 3 * HOUR, 'open', 'BrahminBaron writes only in capitals and does not stop when people ask.', '@BrahminBaron'),
      report('r3', 728, 'bug', 'u08', 6 * HOUR, 'open', 'The chat window moves to the left corner when I change from fullscreen to a window. After a restart it is in the right place again.'),
      report('r4', 726, 'player', 'u06', 2 * DAY, 'closed', 'CapsGoblin floods the trade channel with links.', '@CapsGoblin'),
      report('r5', 725, 'bug', 'u17', 3 * DAY, 'reviewed', 'Event announcements appear twice when two people of the same team start the event.'),
      report('r6', 724, 'player', 'u17', 4 * DAY, 'reviewed', 'SirMoleRat insulted a friend of mine in three channels.', '@SirMoleRat'),
      report('r7', 719, 'bug', 'u05', 12 * DAY, 'closed', 'The user list covers the last message if the font is very large.'),
    ],
    applyFields: [
      { key: 'gameName', label: 'In-game name', long: false, required: true, placeholder: 'Your character name' },
      { key: 'timezone', label: 'Time zone', long: false, required: true, placeholder: 'For example GMT+2' },
      { key: 'availability', label: 'When can you help?', long: false, required: true, placeholder: 'For example 10 hours a week, evenings' },
      { key: 'experience', label: 'Experience', long: true, required: true, placeholder: 'Moderation or community work that you did before' },
      { key: 'motivation', label: 'Why do you want to join?', long: true, required: true, placeholder: '' },
    ],
    applications: [
      { id: 'x1', userId: 'u05', status: 'pending', notes: '', createdAt: ago(20 * HOUR), answers: [{ label: 'In-game name', text: 'DustyHarlan' }, { label: 'Time zone', text: 'EST' }, { label: 'When can you help?', text: '12 hours a week, mostly evenings' }, { label: 'Experience', text: 'I moderated a forum about old radios for three years.' }, { label: 'Why do you want to join?', text: 'I am online most evenings and I already answer questions in Help.' }] },
      { id: 'x2', userId: 'u17', status: 'rejected', notes: 'Joined four weeks ago. Ask again in spring.', createdAt: ago(15 * DAY), answers: [{ label: 'In-game name', text: 'MothmanMaeve' }, { label: 'Time zone', text: 'GMT' }, { label: 'When can you help?', text: 'Weekends' }, { label: 'Experience', text: 'None yet, but I learn fast.' }, { label: 'Why do you want to join?', text: 'I like this community.' }] },
    ],
    rules: [
      rule('k1', 'Threats and hate', 'ai', true, ['block', 'alert']),
      rule('k2', 'Caps sellers', 'preset', true, ['block', 'alert', 'timeout'], { presets: ['scams'], allowed: [] }),
      rule('k3', 'Unknown links', 'link', true, ['block'], { allowed: ['fo76.chat', 'nexusmods.com', 'youtube.com'], exemptRoles: ['Trader'] }),
      rule('k4', 'Mention spam', 'mentions', true, ['block', 'timeout'], { limit: 4 }),
      rule('k5', 'Mild swearing', 'preset', false, ['alert'], { presets: ['profanity'], allowed: [] }),
      rule('k6', 'Account phishing', 'keyword', true, ['alert'], { keywords: ['account name', 'password'], expressions: ['log ?in for (free|caps)'], allowed: [], exemptChannels: ['c5'] }),
      rule('k7', 'Message flood', 'spam', true, ['block', 'mute']),
    ],
    words: [
      { id: 'w1', phrase: 'buy caps', regex: false, test: false },
      { id: 'w2', phrase: 'c.?h.?e.?a.?p caps', regex: true, test: false },
      { id: 'w3', phrase: 'giveaway', regex: false, test: true },
    ],
    violations: [
      violation('v1', 'u18', 'c2', 50 * MINUTE, 'Word filter', 'keyword', 'giveaway', 'Big giveaway at my camp tonight', ['log only']),
      violation('v2', 'u15', 'c1', 6 * DAY, 'Threats and hate', 'ai', 'hate', '[removed]', ['block', 'alert'], { hate: 0.98, harassment: 0.71, violence: 0.04 }),
      violation('v3', 'u13', 'c2', 2 * DAY, 'Caps sellers', 'preset', 'CHEAP CAPS', 'CHEAP CAPS fast delivery >> caps-market.example', ['block', 'alert', 'timeout']),
      violation('v4', 'u13', 'c3', 2 * DAY, 'Unknown links', 'link', 'caps-market.example', 'more at caps-market.example', ['block']),
      violation('v5', 'u09', 'c1', 3 * DAY, 'Mention spam', 'mentions', '6 mentions', '@VaultKettle @DustyHarlan @CranberryJoe @NukaNapkin @TinfoilTed @MothmanMaeve LOOK', ['block', 'timeout']),
      violation('v6', 'u14', 'c5', 4 * DAY, 'Threats and hate', 'ai', 'harassment', 'ask someone who cares, you clown', ['log only'], { harassment: 0.96, hate: 0.12 }),
    ].sort((a, b) => b.createdAt - a.createdAt),
    names: [
      { id: 'l1', pattern: 'Wanderer', match: 'exact', enabled: true, note: 'Placeholder name', createdAt: ago(200 * DAY) },
      { id: 'l2', pattern: 'Plan:', match: 'contains', enabled: true, note: 'Item name, not a player', createdAt: ago(200 * DAY) },
      { id: 'l3', pattern: 'admin|moderator|staff', match: 'regex', enabled: true, note: 'Pretends to be staff', createdAt: ago(120 * DAY) },
      { id: 'l4', pattern: 'Basic Repair Kit', match: 'exact', enabled: false, note: '', createdAt: ago(90 * DAY) },
    ],
    commands: [
      command('d1', '/rules', null, 'private', 'Shows the chat rules', 'Be kind, no real-money trading, no spam. Staff online: [Staff Online]', { cooldown: 10 }),
      command('d2', '/trade', '/t', 'relay', 'Sends a message to Trade', '', { targetId: 'c2', needsText: true, cooldown: 30 }),
      command('d3', '/event', '/e', 'announce', 'Announces an event', '{user} starts {args}. Join in!', { needsText: true, cooldown: 120, toDiscord: true, color: '#e08a4a' }),
      command('d4', '/online', null, 'message', 'Shows how many players are online', 'There are [Player Count] players in {channel}.', { cooldown: 60 }),
      command('d5', '/meet', null, 'server', 'Calls everyone on your server', '{user} is looking for company: {args}', { needsText: true, enabled: false }),
    ],
    embeds: [
      { id: 'g1', name: 'Chat rules', title: 'Chat rules', content: '', url: '', description: '**Be kind.** No insults, no threats.\n\n- No real-money trading\n- No spam or unknown links\n- English in *Global*\n\nBanned? You can [appeal](https://www.fo76.chat/).', color: '#9236a4', author: 'Moderation team', authorIcon: '', thumbnail: '', image: '', footer: 'Last change by OvercastIda', footerIcon: '', timestamp: true, fields: [{ name: 'Questions', value: 'Ask in the Help channel', inline: true }, { name: 'Reports', value: 'Use `/report`', inline: true }] },
    ],
    panels: [
      { id: 'q1', channel: 'roles', roles: [{ emoji: 'A', role: 'Trader' }, { emoji: 'B', role: 'Event alerts' }], createdAt: ago(60 * DAY) },
    ],
    discord: {
      channels: ['mod-log', 'announcements', 'rules', 'roles', 'game-global', 'game-trade', 'game-events'],
      roles: ['Trader', 'Event alerts', 'Builder', 'Bug hunter'],
    },
    audit: [
      audit('h01', 9 * HOUR, 'u13', 'appeal', 'Appeal #214'),
      audit('h02', 26 * HOUR, 'u01', 'ask player', 'Appeal #213'),
      audit('h03', 45 * HOUR, 'u01', 'assign appeal', 'Appeal #213', 'To OvercastIda'),
      audit('h04', 2 * DAY, 'u03', 'ban', 'CapsGoblin', 'Advertised a site that sells caps for real money, after two warnings.'),
      audit('h05', 2 * DAY + 5 * MINUTE, null, 'automatic mute', 'CapsGoblin', 'Broke the rule "Caps sellers"'),
      audit('h06', 19 * HOUR, 'u04', 'mute', 'BrahminBaron', 'Kept posting in capitals after a warning.'),
      audit('h07', 4 * DAY, 'u02', 'ban', 'SirMoleRat', 'Followed another player through three channels with insults.'),
      audit('h08', 6 * DAY, 'u04', 'ban', 'TinfoilTed', 'Posted a slur in the Global channel.'),
      audit('h09', 9 * DAY, 'u01', 'appeal accepted', 'Appeal #212', 'Your brother confirmed the story.'),
      audit('h10', 9 * DAY, 'u01', 'unban', 'FogCrawlerFran', 'Appeal #212 accepted'),
      audit('h11', 18 * DAY, 'u02', 'appeal denied', 'Appeal #209', 'You explained how to copy items and sold the copies.'),
      audit('h12', 19 * DAY, 'u02', 'ban', 'FogCrawlerFran', 'Told a new player that they would find out where they live.'),
    ].sort((a, b) => b.createdAt - a.createdAt),
  }
}

/** Chat lines that the live feed plays. The scores stand in for the AI classifier. */
export const SCRIPT = [
  { userId: 'u07', channelId: 'c1', text: 'Who is up for a walk around the Mire?' },
  { userId: 'u06', channelId: 'c2', text: 'Cranberries are down to 4 each, last call.' },
  { userId: 'u18', channelId: 'c2', text: 'Free caps for everyone who visits my camp' },
  { userId: 'u05', channelId: 'c4', text: 'Encryptid needs one more person with the pylons.' },
  { userId: 'u08', channelId: 'c1', text: 'The toaster predicts rain.' },
  { userId: 'u10', channelId: 'c1', text: 'You are the worst player here and I hope your camp burns down', scores: { harassment: 0.97, 'harassment/threatening': 0.62, violence: 0.35 } },
  { userId: 'u12', channelId: 'c3', text: 'I have the plan for the log cabin doors, two of them.' },
  { userId: 'u11', channelId: 'c1', text: 'Watch my new camp tour at camp-tours.example/latest' },
  { userId: 'u17', channelId: 'c5', text: 'You can turn the user list off in the settings file.' },
  { userId: 'u18', channelId: 'c1', text: 'Send me your account name and you win a prize' },
  { userId: 'u05', channelId: 'c1', text: 'Do not send your account name to anybody. Report it instead.' },
  { userId: 'u11', channelId: 'c1', text: '@DustyHarlan @VaultKettle @CranberryJoe @ToasterOracle @LeakyCanteen come and look' },
  { userId: 'u03', channelId: 'c5', text: 'The update guide is on nexusmods.com if you need it.' },
  { userId: 'u07', channelId: 'c4', text: 'That was a close one. Good team!' },
]

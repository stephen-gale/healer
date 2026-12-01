// Builds the game's 3D models (public/models/*.glb) from the free CC0 packs: KayKit (party, skeletons) and
// Quaternius (monsters). Keeps only the parts and animations the game uses, renames the clips to
// idle / attack / hit / death / cast, shrinks textures and compresses everything.
// Usage: node scripts/build-models.mjs <quaternius raw dir> <KayKit Adventurers dir> <KayKit Skeletons dir>
// (raw dir = models/raw on the `models` branch; the KayKit packs are on GitHub under KayKit-Game-Assets.)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';

const [RAW, ADV, SKEL] = process.argv.slice(2);
const adv = n => `${ADV}/addons/kaykit_character_pack_adventures/Characters/gltf/${n}.glb`;
const skel = n => `${SKEL}/addons/kaykit_character_pack_skeletons/Characters/gltf/${n}.glb`;
const raw = n => `${RAW}/${n}`;

// Which clip plays each role, first match wins.
const ROLES = {
  idle: [/^Idle$/, /^Flying_Idle$/, /Idle/, /Flying/],
  attack: [/^1H_Melee_Attack_Chop$/, /^Dualwield_Melee_Attack_Stab$/, /^2H_Ranged_Shoot$/, /^Spellcast_Shoot$/, /^Unarmed_Melee_Attack_Punch_A$/,
    /^SwordSlash$/, /^Punch$/, /^Bite_Front$/, /^Headbutt$/, /Attack$/, /Attack/],
  hit: [/^Hit_A$/, /^HitReact$/, /^HitRecieve$/, /^RecieveHit$/, /Hit/],
  death: [/^Death_A$/, /^Death$/, /Death/],
  cast: [/^Spellcasting$/],
};

/** key → source file, parts to remove, and the attack clip to prefer. */
const MODELS = {
  // The party.
  knight: { src: adv('Knight'), drop: ['1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Spike_Shield', '2H_Sword'] },
  rogue: { src: adv('Rogue_Hooded'), drop: ['1H_Crossbow', '2H_Crossbow', 'Throwable'], attack: 'Dualwield_Melee_Attack_Stab' },
  hunter: { src: adv('Rogue'), drop: ['Knife', 'Knife_Offhand', '1H_Crossbow', 'Throwable'], attack: '2H_Ranged_Shoot' },
  mage: { src: adv('Mage'), cast: true, drop: ['Spellbook', 'Spellbook_open', '1H_Wand'], attack: 'Spellcast_Shoot' },
  // Enemies.
  goblin: { src: raw('char__Goblin_Male.gltf'), attack: 'SwordSlash' },
  shroom: { src: raw('blob__Mushnub.gltf') },
  ogre: { src: raw('big__Orc.gltf'), attack: 'Weapon' },
  skeleton: { src: skel('Skeleton_Minion') },
  ghoul: { src: raw('char__Zombie_Male.gltf') },
  lich: { src: skel('Skeleton_Mage'), cast: true, attack: 'Spellcast_Shoot' },
  imp: { src: raw('flying__Dragon.gltf') },
  golem: { src: raw('big__BlueDemon.gltf') },
  overseer: { src: raw('big__Demon.gltf') },
  wolf: { src: raw('fbx__Rat.glb') },
  treant: { src: raw('big__Cactoro.gltf') },
  thornback: { src: raw('big__Tribal.gltf') },
  troll: { src: raw('big__Yeti.gltf') },
  wisp: { src: raw('flying__Ghost.gltf') },
  queen: { src: raw('char__Witch.gltf'), attack: 'Shoot_OneHanded' },
  crab: { src: raw('big__Frog.gltf') },
  tidecaller: { src: raw('big__Fish.gltf') },
  brinescale: { src: raw('flying__Squidle.gltf') },
  harpy: { src: raw('big__Birb.gltf') },
  stormling: { src: raw('flying__Hywirl.gltf') },
  stormlord: { src: raw('char__Wizard.gltf'), attack: 'Shoot_OneHanded' },
  sentinel: { src: raw('char__Knight_Golden_Male.gltf'), attack: 'SwordSlash' },
  acolyte: { src: raw('char__Ninja_Male.gltf') },
  vaelith: { src: raw('big__Alien.gltf') },
  // Packs and sub bosses added with the eight-room dungeons.
  slinger: { src: raw('char__Goblin_Female.gltf'), attack: 'Shoot_OneHanded' },
  bat: { src: raw('fbx__Bat.glb') },
  fungalking: { src: raw('big__MushroomKing.gltf') },
  skelwarrior: { src: skel('Skeleton_Warrior') },
  drowned: { src: raw('char__Zombie_Female.gltf') },
  ossin: { src: raw('big__Orc_Skull.gltf'), attack: 'Weapon' },
  slime: { src: raw('fbx__Slime.glb') },
  gargoyle: { src: raw('flying__Goleling.gltf') },
  scorchwing: { src: raw('flying__Dragon_Evolved.gltf') },
  spider: { src: raw('fbx__Spider.glb') },
  adder: { src: raw('fbx__Snake_angry.glb') },
  gnarlfang: { src: raw('big__Monkroose.gltf') },
  raider: { src: raw('char__Viking_Male.gltf'), attack: 'SwordSlash' },
  wraith: { src: raw('flying__Ghost_Skull.gltf') },
  brann: { src: raw('char__VikingHelmet.gltf'), attack: 'SwordSlash' },
  corsair: { src: raw('char__Pirate_Male.gltf'), attack: 'SwordSlash' },
  urchin: { src: raw('blob__GreenSpikyBlob.gltf') },
  bloated: { src: raw('flying__Glub_Evolved.gltf') },
  wasp: { src: raw('flying__Armabee.gltf') },
  archer: { src: raw('char__Elf.gltf'), attack: 'Shoot_OneHanded' },
  voltwing: { src: raw('flying__Armabee_Evolved.gltf') },
  paladin: { src: raw('char__Knight_Golden_Female.gltf'), attack: 'SwordSlash' },
  stalker: { src: raw('char__Ninja_Sand.gltf') },
  nyx: { src: raw('big__Ninja.gltf') },
};

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const only = process.argv.slice(5);
let total = 0;
for (const [key, m] of Object.entries(MODELS)) {
  if (only.length && !only.includes(key)) continue;
  const doc = await io.read(m.src);
  const root = doc.getRoot();
  for (const n of root.listNodes()) if (m.drop?.includes(n.getName())) n.dispose();
  // Pick a clip per role, strip any "Armature|" prefix, drop the rest.
  const anims = root.listAnimations();
  const short = a => a.getName().replace(/^.*\|/, '');
  const keep = new Map();
  for (const [role, pats] of Object.entries(ROLES)) {
    if (role === 'cast' && !m.cast) continue;
    const want = role === 'attack' && m.attack ? [new RegExp(`^${m.attack}$`), ...pats] : pats;
    for (const p of want) { const a = anims.find(x => p.test(short(x)) && ![...keep.values()].includes(x)); if (a) { keep.set(role, a); break; } }
  }
  // Samplers outlive their animation unless disposed too, and keep all their keyframes in the file.
  for (const a of anims) if (![...keep.values()].includes(a)) { a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(x => x.dispose()); a.dispose(); }
  for (const [role, a] of keep) a.setName(role);
  // Drop channels that never move (they only bloat the file): the node's rest pose already matches them.
  const getRest = (n, path) => (path === 'translation' ? n.getTranslation() : path === 'rotation' ? n.getRotation() : path === 'scale' ? n.getScale() : null);
  for (const a of keep.values()) for (const c of a.listChannels()) {
    const node = c.getTargetNode(), out = c.getSampler()?.getOutput(), rest = node && getRest(node, c.getTargetPath());
    if (!out || !rest) continue;
    const arr = out.getArray(), k = out.getElementSize(), eps = 1e-4;
    let still = true;
    for (let i = 0; i < arr.length && still; i++) if (Math.abs(arr[i] - rest[i % k]) > eps) still = false;
    if (still) { const smp = c.getSampler(); c.dispose(); smp?.dispose(); }
  }
  await doc.transform(resample(), prune(), dedup(), weld(),
    // Lossless: the monsters' colour atlas is a few pixels per colour, and lossy WebP smears them into grey.
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256], lossless: true }), prune());
  await doc.transform(meshopt({ encoder: MeshoptEncoder }));
  const out = `public/models/${key}.glb`;
  await io.write(out, doc);
  const size = statSync(out).size; total += size;
  console.log(key.padEnd(11), `${(size / 1024).toFixed(0)} KB`.padStart(7), [...keep.keys()].join(' '));
}
console.log('total', `${(total / 1024).toFixed(0)} KB`);

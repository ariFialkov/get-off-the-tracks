// Every 3D asset in the game, built by calling the SAME builders the game uses — so the catalog
// can never drift from what ships. Each entry describes where the asset lives and how to reskin it.
import * as THREE from 'three';
import { C, MAT, box, merge } from '../kit.js';
import { getProtos, BIOMES } from '../props.js';
import { carGeo as trainCar } from '../train.js';
import * as M from '../models.js';
import * as S from '../setpieces.js';
import { Breakable } from '../vfx.js';
import { Track } from '../track.js';
import { Terrain } from '../terrain.js';
import { RNG } from '../rng.js';

export { BIOMES, C };
export const CATEGORIES = ['Train', 'Scenery', 'Smashables', 'Set pieces', 'Structures', 'Vehicles & creatures', 'Finale obstacles', 'Environment'];
export const EVENT_NAMES = {
  intro: 'Intro breakout', filler: 'Filler (between events)', wall: 'Brick wall', station: 'Central Station', building: 'Demolition zone', intersection: 'Rush hour crossing',
  tunnel: 'Into the dark (tunnel)', downhill: 'The big drop', hill: 'Launch hill', highbridge: 'Sky bridge / Forest crossing', cliff: 'Cliffhanger', race: 'Race to the switch',
  truck: 'Stunt crossing (truck jump)', moto: 'The stowaway (motorcycle)', waterfall: 'Waterfall pass', canyon: 'Canyon gap', storm: 'Thunderhead (storm)', maze: 'Switch maze',
  viaduct: 'Collapsing viaduct', helicopter: 'Air pursuit', whale: 'Open water (whale)', finale: 'Finale / derailment', everywhere: 'Everywhere (open track)',
};

const mesh = (geo, mat = MAT.solid) => new THREE.Mesh(geo, mat);
const group = (...objs) => { const g = new THREE.Group(); g.add(...objs); return g; };
const brk = (build) => { const b = new Breakable(); build(b); return b.group; };
const SOLID = 'Vertex-coloured Lambert (MAT.solid)';
const GLOSS = 'Vertex-coloured Phong, glossy (MAT.gloss)';
const GLOW = 'Unlit emissive, blooms (MAT.glow)';
const ORIGIN = 'Origin on the track centre line at ground / rail-base height. +Z is the direction of travel, +X is the right-hand side.';

// ---- scenery prototypes (instanced along the track by terrain.js) -------------------------
const PROTO_INFO = {
  tree: ['Round tree', 'Broadleaf tree with a lumpy layered canopy. Leaf colours come from the biome.'],
  tree2: ['Tall tree', 'Poplar-style stacked canopy.'],
  tree3: ['Flat-top tree', 'Wide, layered canopy on a taller trunk.'],
  pine: ['Pine', 'Four-tier conifer. Used densely on mountains, tunnels and valley floors.'],
  bush: ['Bush', 'Three lumps with accent-coloured berries.'],
  rock: ['Rock cluster', 'Three smooth noise-displaced rocks.'],
  tuft: ['Grass tuft', 'Three blades; scattered in a tidy row along the ballast edge.'],
  house: ['House (cream / coral roof)', 'Gabled cottage. Front door faces the track.'],
  house2: ['House (white / teal roof)', 'Colour variant of the cottage.'],
  house3: ['House (yellow / navy roof)', 'Colour variant of the cottage.'],
  barn: ['Barn', 'Red barn with white cross-braced doors.'],
  silo: ['Silo', 'Banded grain silo with ladder.'],
  turbine: ['Wind turbine', 'Static (blades do not spin). 26 m hub height.'],
  fence: ['Fence segment', '8 m picket-rail segment, tiled end to end.'],
  bale: ['Hay bale', 'Round bale lying on its side.'],
  lamp: ['Street lamp', 'Arm points toward the track. Has an emissive lamp strip.'],
  solar: ['Solar panel', 'Tilted panel on two posts, placed in grids.'],
  sheep: ['Sheep', 'Woolly body, dark face and legs.'],
  flowers: ['Flower bed', 'Round bed of nine blooms in biome accent colours.'],
  gantry: ['Catenary gantry', 'Spans the track every 48 m on open line. Has small emissive signal lamps.'],
  signal: ['Signal', 'Two-aspect trackside signal with emissive lamps on both faces.'],
  greenhouse: ['Greenhouse', 'Glass house with white frame.'],
  tank: ['Water tank', 'Small elevated tank (scenery only, not the smashable water tower).'],
  pole: ['Utility pole', 'Wooden pole with crossarms and insulators.'],
  cloud: ['Cloud', 'Five soft lumps. Unlit, tinted by the sky mood (MAT.cloud).'],
};

function sceneryEntries() {
  return Object.keys(PROTO_INFO).map((key) => ({
    id: `scenery/${key}`, name: PROTO_INFO[key][0], cat: 'Scenery', file: 'src/props.js', builder: `getProtos(biome).${key}`, type: 'Instanced prop',
    used: ['everywhere'], biome: true, notes: PROTO_INFO[key][1] + ' Base sits at y = 0; anything with a front faces local −X (toward the track when placed on the +X side) and is mirrored for the other side.',
    materials: key === 'cloud' ? ['Unlit white, transparent (MAT.cloud)'] : ['lamp', 'gantry', 'signal'].includes(key) ? [SOLID, GLOW] : [SOLID],
    build: (ctx) => { const p = getProtos(ctx.biome)[key]; const g = group(mesh(p.geo, p.mat === 'cloud' ? MAT.cloud : MAT.solid)); if (p.glow) g.add(mesh(p.glow, MAT.glow)); return g; },
  }));
}

const smash = (key, name, used, notes) => ({
  id: `smash/${key}`, name, cat: 'Smashables', file: 'src/models.js', builder: `SMASH.${key}.build(breakable)`, type: 'Breakable', used, materials: key === 'barrier' ? [SOLID, GLOW] : [SOLID],
  notes: notes + ' Every piece is its own mesh that becomes a flying rigid body on impact, so keep the piece breakdown when reskinning. Debris colours are listed in SMASH.' + key + '.colors.',
  build: () => brk((b) => M.SMASH[key].build(b)),
});
const geo = (id, name, cat, file, builder, used, notes, make, extra = {}) => ({ id, name, cat, file, builder, used, notes, type: 'Static mesh', materials: [SOLID], build: (ctx) => mesh(make(ctx)), ...extra });

export function buildRegistry() {
  const flat = (z) => ({ x: 0, y: 0 });
  const wfPath = [[20, 50], [14, 49], [9, 44], [5, 33], [2.4, 18], [0.8, 6], [0, 1.2], [-3.5, 0.4], [-6.2, -0.4], [-8, -5], [-9.4, -18], [-10.2, -40], [-10.6, -74]];
  return [
    // ---------------- Train ----------------
    { id: 'train/loco', name: 'Locomotive', cat: 'Train', file: 'src/train.js', builder: "carGeo('loco', accent)", type: 'Animated actor', used: ['everywhere', 'race', 'maze'], materials: [GLOSS, GLOW],
      notes: 'Bullet-style nose car, 19.6 m. Origin at the car centre on the rail top, nose toward +Z. The accent colour (stripe, chin, roof stripe, wheel hubs) is a parameter: the player train picks coral / teal / blue / orange per round; rival and maze trains reuse this model with purple, teal, yellow, blue and orange accents. Headlights are a separate emissive mesh plus an additive glow sprite.',
      build: () => { const g = trainCar('loco', C.coral); return group(mesh(g.solid, MAT.gloss), mesh(g.glow, MAT.glow)); } },
    { id: 'train/car', name: 'Passenger car', cat: 'Train', file: 'src/train.js', builder: "carGeo('car', accent)", type: 'Animated actor', used: ['everywhere', 'race', 'maze'], materials: [GLOSS],
      notes: 'Passenger carriage, 19.6 m, three per player train. Same accent parameter as the locomotive. Includes doors, window pillars, roof units, gangway and two bogies.', build: () => mesh(trainCar('car', C.coral).solid, MAT.gloss) },
    { id: 'train/freight', name: 'Freight car (hollow)', cat: 'Train', file: 'src/train.js', builder: "carGeo('freight', accent)", type: 'Animated actor', used: ['everywhere', 'moto'], materials: [SOLID],
      notes: 'Tail car. Hollow with thin walls and an open door on the +X side — the motorcycle rides down the inside and jumps out of that door, and one shot is filmed from inside, so the interior must stay clear along the centre aisle. Crates sit against the −X wall at the front.', build: () => mesh(trainCar('freight', C.coral).solid, MAT.solid) },

    // ---------------- Scenery ----------------
    ...sceneryEntries(),

    // ---------------- Smashables ----------------
    smash('barrier', 'Road barriers', ['filler'], 'Three striped barriers, four cones and two warning lamps.'),
    smash('billboard', 'Billboard', ['filler'], 'Eight panel tiles on two posts straddling the track. Panel colours are picked at random from the bright palette each time.'),
    smash('crates', 'Crate stack', ['filler', 'race'], '4-3-2 pyramid of wooden crates. Also the pile the rival train crashes into.'),
    smash('construction', 'Construction site', ['filler'], 'Scaffold, planks, fence panels, cement mixer and cones.'),
    smash('bales', 'Hay wagon', ['filler'], 'Flatbed wagon with a 3-2-1 stack of bales.'),
    smash('watertower', 'Water tower', ['filler'], 'Eight-stave tank on four legs; triggers a water splash when hit.'),
    smash('wall', 'Brick wall', ['wall'], 'Fifty-four bricks, a coping stone and hazard plates.'),
    { id: 'smash/planks', name: 'Boarded-up tunnel planks', cat: 'Smashables', file: 'src/setpieces.js', builder: 'boardedUp()', type: 'Breakable', used: ['intro'], materials: [SOLID],
      notes: 'The messy nailed-on boards and warning plate over the intro tunnel mouth. Plank sizes, offsets and tilts are randomised on every build, so no two rounds match exactly. The headlight glow has to show through the gaps, so keep gaps between boards.', build: () => S.boardedUp().b.group },
    { id: 'smash/gates', name: 'Crossing gates', cat: 'Smashables', file: 'src/models.js', builder: 'crossingGate()', type: 'Breakable', used: ['intersection'], materials: [SOLID, GLOW], notes: 'Two striped booms with posts and red lamps.', build: () => M.crossingGate().group },
    { id: 'smash/truck', name: 'Delivery truck (crossing)', cat: 'Smashables', file: 'src/setpieces.js', builder: 'crossingTruck()', type: 'Breakable', used: ['intersection'], materials: [SOLID, GLOSS],
      notes: 'The truck that gets caught on the crossing: cab, chassis and eight cargo boxes. Modelled facing +Z and rotated 90° in the event so it straddles the track.', build: () => S.crossingTruck().group },
    { id: 'smash/station', name: 'Station hall', cat: 'Smashables', file: 'src/models.js', builder: 'stationHall()', type: 'Breakable', used: ['station'], materials: [SOLID],
      notes: 'Two glass curtain walls, side wings, roof slabs, clock tower and benches. The train passes through the middle; parts above 7.8 m collapse instead of flying forward.', build: () => M.stationHall().group },
    { id: 'smash/tower', name: 'Demolition tower', cat: 'Smashables', file: 'src/models.js', builder: 'tower()', type: 'Breakable', used: ['building'], materials: [SOLID],
      notes: 'Seven-storey block straddling the track. The open ground floor is punched through; upper floors drop with a delay by height, so floors must stay as separate slabs and wall panels.', build: () => M.tower().group },
    { id: 'smash/striketree', name: 'Lightning tree', cat: 'Smashables', file: 'src/models.js', builder: 'strikeTree(biome)', type: 'Breakable', used: ['storm', 'finale'], biome: true, materials: [SOLID], notes: 'Lone tree that lightning hits as the train passes: trunk plus three canopy lumps.', build: (ctx) => M.strikeTree(ctx.biome).group },

    // ---------------- Set pieces ----------------
    geo('set/rail-stubs-lip', 'Bent rail stubs (cliff lip)', 'Set pieces', 'src/setpieces.js', 'railStubsLip()', ['intro'], 'Twisted rail ends and two rocks where the track breaks off before the first jump.', () => S.railStubsLip()),
    geo('set/rail-stubs-landing', 'Bent rail stubs (landing)', 'Set pieces', 'src/setpieces.js', 'railStubsLanding()', ['intro'], 'Twisted rail ends where the track resumes after the first jump.', () => S.railStubsLanding()),
    geo('set/platform', 'Station platform segment', 'Set pieces', 'src/setpieces.js', 'stationPlatform()', ['station'], '12 m platform slab with yellow safety lines, instanced down both sides of the track.', () => S.stationPlatform(), { type: 'Instanced prop' }),
    geo('set/canopy', 'Station canopy segment', 'Set pieces', 'src/setpieces.js', 'stationCanopy()', ['station'], '12 m roof segment that floats above the platform (posts are a separate asset).', () => S.stationCanopy(), { type: 'Instanced prop' }),
    geo('set/post', 'Station post + sign', 'Set pieces', 'src/setpieces.js', 'stationPost()', ['station'], 'Canopy post with a blank navy sign board.', () => S.stationPost(), { type: 'Instanced prop' }),
    geo('set/bench', 'Station bench', 'Set pieces', 'src/setpieces.js', 'stationBench()', ['station'], 'Wooden bench; modelled 1.6 m up because it sits on the platform.', () => S.stationBench(), { type: 'Instanced prop' }),
    geo('set/crossing-road', 'Level-crossing road', 'Set pieces', 'src/setpieces.js', 'crossingRoad()', ['intersection'], '300 m of two-lane road crossing the track at right angles, with lane dashes, edge lines and a concrete crossing pad.', () => S.crossingRoad()),
    geo('set/buffer-stop', 'Siding buffer stop', 'Set pieces', 'src/setpieces.js', 'bufferStop()', ['race'], 'Small buffer at the end of the rival train\'s siding.', () => S.bufferStop()),
    geo('set/switch-stand', 'Switch stand', 'Set pieces', 'src/setpieces.js', 'switchStand()', ['race', 'maze'], 'Yellow point-motor box with lever. A glowing lamp sphere (green/red) is added above it in the event code.', () => S.switchStand()),
    geo('set/stunt-ramps', 'Stunt ramps + road', 'Set pieces', 'src/setpieces.js', 'stuntRamps()', ['truck'], 'Two timber ramps either side of the track with their approach roads. The truck\'s flight path is hard-coded to this ramp height (7.6 m lip at ±14.5 m).', () => S.stuntRamps()),
    geo('set/bridge-end', 'Broken bridge end', 'Set pieces', 'src/setpieces.js', 'brokenBridgeEnd(d)', ['canyon'], 'Ragged deck, dangling rails and a snapped truss chord at each side of the canyon gap (d = +1 take-off side, −1 landing side).', () => S.brokenBridgeEnd(1)),
    geo('set/overpass', 'Road overpass', 'Set pieces', 'src/setpieces.js', 'overpass()', ['helicopter'], 'Concrete road bridge over the track. The helicopter banks through the bay between the pillars at −9.5 m and −31 m, so keep that opening and the 10.7 m clearance.', () => S.overpass()),
    { id: 'set/rainbow', name: 'Waterfall rainbow', cat: 'Set pieces', file: 'src/setpieces.js', builder: 'rainbow()', type: 'Static mesh', used: ['waterfall'], materials: ['Unlit additive, 40% opacity (one material per band)'], notes: 'Six half-torus bands. Colours are literal hex values in the builder.', build: () => S.rainbow() },
    { id: 'set/waterfall', name: 'Waterfall sheet', cat: 'Set pieces', file: 'src/models.js', builder: 'waterfallMesh(path, len)', type: 'Animated shader', used: ['waterfall'], materials: ['Custom scrolling-streak shader (inline in waterfallMesh)'], noExport: true,
      notes: 'A ribbon swept along a cross-section path (defined in the waterfall event): over the cliff top, down onto the track, then off the outer edge. The look is entirely the fragment shader — edit the two colours and streak maths there.', build: () => M.waterfallMesh(wfPath, 30) },

    // ---------------- Structures ----------------
    geo('struct/bridge-truss', 'Truss bridge segment', 'Structures', 'src/models.js', 'bridgeGeos(true, color).deck', ['highbridge', 'canyon'], '12 m deck with rails, sleepers and side trusses. Truss colour is a parameter (red over water, teal over forest).', () => M.bridgeGeos(true, C.red).deck, { type: 'Instanced prop' }),
    geo('struct/bridge-plain', 'Viaduct deck segment', 'Structures', 'src/models.js', 'bridgeGeos(false).deck', ['viaduct', 'whale'], '12 m plain deck with parapets, rails and sleepers. On the collapsing viaduct each segment is a separate mesh that falls away behind the train.', () => M.bridgeGeos(false, C.red).deck, { type: 'Instanced prop' }),
    geo('struct/pier', 'Bridge pier', 'Structures', 'src/models.js', 'bridgeGeos().pier', ['highbridge', 'canyon', 'viaduct', 'whale'], 'Unit-height block (1 m) that hangs down from y = 0 and is scaled in Y to reach the ground — up to ~145 m in the canyon. Avoid detail that would stretch badly.', () => M.bridgeGeos(false, C.red).pier, { type: 'Instanced prop' }),
    geo('struct/pier-cap', 'Pier cap', 'Structures', 'src/models.js', 'bridgeGeos().cap', ['highbridge', 'canyon', 'viaduct', 'whale'], 'Unscaled capital that sits between the deck and the stretched pier.', () => M.bridgeGeos(false, C.red).cap, { type: 'Instanced prop' }),
    { id: 'struct/tunnel-ring', name: 'Tunnel portal ring', cat: 'Structures', file: 'src/models.js', builder: 'portalRing()', type: 'Static mesh', used: ['intro', 'tunnel'], materials: ['Flat concrete Lambert (created in events.js tunnel())'], notes: 'Extruded arch collar at each tunnel mouth. Not vertex-coloured: its colour is the material colour set in tunnel().', build: () => mesh(M.portalRing(), new THREE.MeshLambertMaterial({ color: C.concrete })) },
    geo('struct/tunnel-wall', 'Tunnel headwall', 'Structures', 'src/kit.js', 'archWall(w, h, rx, ry, depth, color)', ['intro', 'tunnel'], 'Concrete face embedded in the hillside behind the portal ring. Height is computed per tunnel (14–21 m) from the terrain.', () => M.archWall(23, 18, 7.2, 8.4, 1.6, C.concrete)),
    { id: 'struct/tunnel-hood', name: 'Tunnel hood + bore', cat: 'Structures', file: 'src/events.js', builder: 'tunnel(W, z0, z1) → sweep(…, HOOD / TUBE)', type: 'Swept along track', used: ['intro', 'tunnel'], materials: ['Concrete Lambert, double-sided (hood)', 'Unlit near-black, double-sided (bore, MAT.tube)', GLOW + ' — ceiling light strips'],
      notes: 'Arch profiles (HOOD 7.3 × 8.5 m, TUBE 6.4 × 7.6 m in models.js) are swept along the curving track, so there is no fixed mesh: reskin by changing the profile or the three materials. Shown here as a straight 24 m sample.',
      build: () => group(mesh(M.sweep(flat, 0, 24, 3, M.HOOD), new THREE.MeshLambertMaterial({ color: C.concreteD, side: THREE.DoubleSide })), mesh(M.sweep(flat, -1, 25, 3, M.TUBE), MAT.tube), mesh(box(0.2, 0.3, 5, 0xfff0c0).translate(-5.6, 4.6, 12), MAT.glow), mesh(box(0.2, 0.3, 5, 0xfff0c0).translate(5.6, 4.6, 12), MAT.glow)) },

    // ---------------- Vehicles & creatures ----------------
    geo('veh/car', 'Road car', 'Vehicles & creatures', 'src/models.js', 'carGeo(color)', ['intersection'], 'Small hatchback. Body colour is a parameter (coral, yellow, teal, white, purple, orange in traffic).', () => M.carGeo(C.coral), { type: 'Animated actor', materials: [GLOSS], build: () => mesh(M.carGeo(C.coral), MAT.gloss) }),
    geo('veh/truck', 'Stunt truck', 'Vehicles & creatures', 'src/models.js', 'truckGeo(color)', ['truck'], 'Box truck that jumps the train. Cab and stripe colour is a parameter (orange in game).', () => M.truckGeo(C.orange), { type: 'Animated actor', materials: [GLOSS], build: () => mesh(M.truckGeo(C.orange), MAT.gloss) }),
    { id: 'veh/heli', name: 'Helicopter', cat: 'Vehicles & creatures', file: 'src/models.js', builder: 'heli()', type: 'Animated actor', used: ['helicopter'], materials: [GLOSS, SOLID],
      notes: 'Three meshes in a group: body, main rotor and tail rotor. The rotors are separate because they spin (userData.rotor / userData.tail) — keep them as their own meshes centred on their hubs.', build: () => M.heli() },
    { id: 'veh/bike', name: 'Motorcycle + rider', cat: 'Vehicles & creatures', file: 'src/models.js', builder: 'bike()', type: 'Animated actor', used: ['moto'], materials: [GLOSS], notes: 'Single mesh: bike and rider together. Must fit down the freight car aisle and through its side door (under ~2.4 m tall, ~1 m wide).', build: () => M.bike() },
    { id: 'veh/whale', name: 'Whale', cat: 'Vehicles & creatures', file: 'src/models.js', builder: 'whale()', type: 'Animated actor', used: ['whale'], materials: [GLOSS], notes: 'Single mesh, nose toward +Z, about 34 m long. It arcs over the train, so the belly is on show from below.', build: () => M.whale() },

    // ---------------- Finale obstacles ----------------
    { id: 'finale/buffer', name: 'End-of-line mega buffer', cat: 'Finale obstacles', file: 'src/models.js', builder: 'megaBuffer()', type: 'Static mesh', used: ['finale'], materials: [SOLID, GLOW], notes: 'Indestructible concrete block. The impact face is at z ≈ 0.5 and the train nose stops 1 m short of the origin, so keep the front face there.', build: () => M.megaBuffer() },
    { id: 'finale/boulder', name: 'Rockslide boulder', cat: 'Finale obstacles', file: 'src/models.js', builder: 'boulder(rockColor)', type: 'Static mesh', used: ['finale'], biome: true, materials: [SOLID], notes: 'Giant boulder plus five smaller rocks. Main rock takes the biome rock colour.', build: (ctx) => M.boulder(ctx.biome.rock) },
    { id: 'finale/crater', name: 'Lightning crater', cat: 'Finale obstacles', file: 'src/models.js', builder: 'crater()', type: 'Static mesh', used: ['finale'], materials: [SOLID], notes: 'Scorched disc, ring of rocks and two bent rails. Appears under a white flash when lightning blows up the track.', build: () => M.crater() },
    geo('finale/warn-sign', 'Warning sign', 'Finale obstacles', 'src/models.js', 'warnSign()', ['finale', 'intro'], 'Yellow diamond with an exclamation mark. Three pairs line the approach to the final obstacle; one pair flanks the intro tunnel.', () => M.warnSign()),

    // ---------------- Environment ----------------
    { id: 'env/terrain', name: 'Terrain chunk (with rails + scenery)', cat: 'Environment', file: 'src/terrain.js', builder: 'new Terrain(track, biome, seed).build(i)', type: 'Procedural', used: ['everywhere'], biome: true, noExport: true,
      materials: ['Vertex-coloured Lambert × tiling ground detail texture', 'Flat steel Lambert (rails, MAT.rail)', 'Flat brown Lambert (sleepers, MAT.sleeper)'],
      notes: 'A 96 m slice of the heightfield strip, generated around the track. Ground colours are computed per vertex in Terrain.build(): biome grass, patchwork fields (biome.fields), layered rock on steep faces, snow on peaks, ballast under the rails. The grain comes from groundTexture() (a generated 256 px canvas). Rails and sleepers are built in Terrain.rails().',
      build: (ctx) => { const t = new Terrain(new Track(new RNG(7), -1e9), ctx.biome, 7, new THREE.Group()); const g = t.build(4); g.removeFromParent(); return g; } },
    { id: 'env/water', name: 'Water surface', cat: 'Environment', file: 'src/kit.js', builder: 'MAT.water', type: 'Animated shader', used: ['highbridge', 'canyon', 'whale', 'waterfall'], noExport: true, materials: ['Custom shader: two-tone swell, glints, foam (MAT.water)'],
      notes: 'A flat plane; the look is all shader. Uniforms `deep` and `shallow` set the two colours (shallow is tinted toward the sky mood each round).', build: () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), MAT.water); m.rotation.x = -Math.PI / 2; return m; } },
    { id: 'env/sky', name: 'Sky dome + lighting moods', cat: 'Environment', file: 'src/main.js', builder: 'MOODS[ ] + sky ShaderMaterial', type: 'Procedural', used: ['everywhere'], noMesh: true, materials: ['Gradient sky shader with sun disc, halo and cirrus streaks'],
      notes: 'No model. Four moods (clear day, golden hour, pink dawn, teal noon) each set sky top/horizon colours, sun colour/angle and bounce light; storms lerp toward the grey SKY.sTop / sHor. Fog always matches the horizon colour.' },
    { id: 'env/particles', name: 'Particles, debris, lightning', cat: 'Environment', file: 'src/vfx.js', builder: 'VFX (puff, sparks, stars, explosion, splash, debris, bolt, ring)', type: 'Procedural', used: ['everywhere'], noMesh: true, materials: ['Soft billboard shader (alpha + additive)', 'Instanced rounded cube (debris)'],
      notes: 'No models. Colours are passed in at each call site as linear RGB triples (search for vfx.stars / vfx.puff / vfx.explosion). Debris cubes take their colours from the smashed object\'s colour list.' },
  ];
}

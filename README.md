# Stillwater

Seated rowing with WebXR, WebGL 2 and noclip.website's TypeScript viewer.
Use Git, Git LFS, Node.js 24 and npm on a filesystem that supports symbolic links. On Nix, run `nix-shell` first.

```sh
git lfs install --local
git lfs pull
git submodule update --init vendor/noclip.website
npm ci
npm run dev
```

Open [Aurora Sound](https://azrael.lan:8443/) on a PC. Use the map button to
choose a map with a bundled course. Pick an **On course** spawn to join it
or choose **Free drive**. Open **Debug** to browse the active scene catalog. When multiple sets are available, choose a set first or search across
all maps by name. Use the arrow keys or a gamepad to browse the grid. Enter or A advances
through the starting point, direction and launch controls. Escape or B goes
back. Each distance totals the physical routes on that map. The flat minimap
shows every branch immediately. Terrain appears within four metres of
where you travel, including free drive, and persists between visits.
Finish a segment to unlock its destination as a starting point. Previous
rides count. Choose a location under **Unlocked junctions** and use **Head
towards** to pick an outgoing track. The orange arrow previews your heading.
Restart returns to that junction facing the same way. Clearing map progress
removes the unlocked starts for that rider. Click the picker minimap to enlarge it. The full survey stays behind
the spoiler control. Height layers are available in the authoring tools.

## Stillwater courses

On narrow screens, tap the course name to choose a map. Open **Menu** for Settings, Trails and Stats. Row and Cruise stay on screen during manual rides.

Read the [dev log](blog/index.html) for the phone view at Haven, Monsoon Market and the proposed Lock Flight.

Read the [map history and creative direction](docs/map-history.md) before designing a new ride.

Use the [route atlas](https://azrael.lan:8443/docs/maps.html) to compare the eight
networks at one scale and launch any course. Aurora Sound is the default.
The other game groups remain available for reference testing. Bookmarks for
the three retired demos start at Haven. Existing rider data stays in the browser.

| Course | First trip |
| --- | --- |
| [Copper Narrows](https://azrael.lan:8443/?spawn=Prospect#Stillwater/Copper) | Start under the sandstone arch. At Mine, take The Neck to reach the upper canyon. |
| [Lantern Gardens](https://azrael.lan:8443/?spawn=Festival#Stillwater/Lanterns) | Row past the floating lanterns and choose between the ponds and the long temple excursion. |
| [Crownmere](https://azrael.lan:8443/?spawn=Mill#Stillwater/Crownmere) | Take Ford to Drawbridge, circle the keep, then head out on the loch from Banner. |
| [Meridian Station](https://azrael.lan:8443/?spawn=Launch#Stillwater/Meridian) | Chain the accelerator rings for longer glides. The three gold rings give a stronger push before Core. |
| [Monsoon Market](https://azrael.lan:8443/?spawn=Market#Stillwater/Monsoon) | Row through the floating market in the rain, then take the mangroves out to the bay and return past the limestone towers. |

With Vite running, check these five courses with
`SCENE='Copper|Lanterns|Crownmere|Meridian|Monsoon' node tools/check-coral.mjs`.
Run `XR_MAPS='Coral Bay|Copper Narrows|Lantern Gardens|Crownmere|Meridian Station|Monsoon Market' node tools/check-cockpit.mjs`
to include all eight maps in the simulated stereo test. It starts in Aurora
Sound and visits Sunspire before switching to the listed maps.

[What you can see from the boat](https://azrael.lan:8443/docs/vistas/) is an illustrated [map design write-up](docs/vistas/index.html) on Sunspire, Coral Bay and Aurora Sound.

[Aurora Sound](https://azrael.lan:8443/?spawn=Haven#Stillwater/Aurora)
launches between two rows of fishing cabins below the rail viaduct. Follow
Rail Reach toward Chapel and Glacier or take Wharf for the eastern valley.
The Cavern launch faces into the ice tunnel. See the [fjord chart](docs/aurora.svg)
or regenerate it with `node tools/aurora-chart.mjs`. Run
`SCENE=Aurora node tools/check-coral.mjs` for the turn and steering checks,
`SCENE=Aurora node tools/check-sunspire.mjs` for visibility and
`XR_MAPS='Aurora Sound' node tools/check-cockpit.mjs` for simulated stereo.

[Coral Bay](https://azrael.lan:8443/?spawn=Cabana#Stillwater/CoralBay)
starts on the beach boardwalk. Cruise follows a 31-link tour.
Choose East Avenue to ride past the Ferris wheel or Cape for open water. Lean while the
exit prompt is visible, before the boat starts rounding the corner.
The [street chart](docs/coral.svg) distinguishes roads, ramps and water.
Regenerate it with `node tools/coral-chart.mjs`. With Vite running, use
`node tools/check-coral.mjs` for turn clearance and
`SCENE=CoralBay node tools/check-sunspire.mjs` for visibility checks.

[Sunspire Island](https://azrael.lan:8443/?spawn=Marina#Stillwater/Sunspire)
starts on the water. At Quay take Old Town for the inland roads or West Reach
for the coast. From Pines, High Pass climbs to the observatory and Fern Cave
leads back toward the town. The underground river starts at Waterfall and
crosses beneath both mountain roads. See the [route chart](docs/sunspire.svg)
for the full network. Run `node tools/sunspire-chart.mjs` to redraw it after
changing the junctions in `src/game/sunspire.ts`.

Press Space for a stroke or use Cruise. In free drive, steer with ← and →.
On Quake maps, ↑ and ↓ change height. On a course, hold ← or → for a quarter
second approaching a fork. A plus marks an unexplored exit.
Buoys are visible by default, including in free drive. Gold marks new paths
and teal marks visited ones. T or the Trails button toggles this preference.
F switches between the course and free drive on routed maps. R restarts and keeps exploration
history. Studio opens noclip's camera editor.

Run `npm test` for simulation checks, `npm run build` for type checking and
a static build in `dist/`, and `npm run preview` to inspect it.
The tests also check the packed original meshes for differently coloured faces sharing the same area on the same plane and for faces coincident with their own reflections. Run `node tools/check-overlaps.mjs --details` for triangle indices and coordinates in metres.
Run `node tools/check-lineup.mjs` against that build to check all eight launches, thumbnails and the retired bookmarks.

## Publishing Stillwater

GitHub Pages serves one full build from `npm run build` and `dist/`.
The original rides appear first. Enter `/testmaps` in the map search and press
Enter to unlock the test catalog, just as on the development server.
The test catalog loads lazily in the same app. There is no separate test-map deployment.
Remote scene assets load from noclip.website; the build does not copy `public/data/`.
Deploy to an empty directory or remove stale assets from earlier deployments.

## Optional test maps

In development or the regular `dist/` build, click the current map name, enter
`testmaps` in **Find a map**, and press **Enter**. The tab reloads. Repeat to
hide the catalog. Each profile remembers its own choice across sessions and
save transfers. New profiles start with original rides. Locked test bookmarks
return to Aurora without applying the old spawn or camera.

The picker lists routed rides, including linked areas. **Debug** lists all upstream scenes. The regular build includes screenshots,
authored course data, flat survey diagrams and a lazy-loaded module with
noclip scene loaders. These files are publicly readable if you host that build.
The browser requests game assets directly from `https://z.noclip.website/`.
Run `node tools/check-lineup.mjs --live` to include a networked ride in the smoke test.

## Standalone Sunspire

Run `npm run build:sunspire` and serve the contents of `dist-sunspire/`
from the site root over HTTPS for WebXR. This target starts at South Quay.
Its asset allowlist includes the island thumbnail, five synthesized effects,
the existing credited recording of Clear Waters, and viewer support files.
The full Vite catalog remains available with `npm run dev`.
Use `node tools/check-sunspire-build.mjs` to smoke-test the standalone output
in Chromium with external requests blocked.

## External control API

Another web app can show the game and move the boat, for example with the data of a
real rowing machine. [Ergometer Space](https://ergometer-space.org) uses it for
Concept2 machines. The API is off by default: without `?control=external` in the
address the game does not change. The code is in `src/external.ts`.

Show `https://traverseda.github.io/rowing/?control=external` in an iframe. The game and
the page around it then send each other messages with `postMessage`:

| Direction | Message | Meaning |
| --- | --- | --- |
| game → app | `{source:'stillwater', type:'ready', version:1, place}` | The game is loaded. Earlier messages are lost. |
| app → game | `{target:'stillwater', type:'data', speed, distance}` | The current values of the rower. |
| app → game | `{target:'stillwater', type:'stroke'}` | The rower starts a stroke. |

- `ready` comes again when the rider chooses another map, because the page reloads.
  `place` is the query and hash of the game. Add it to the address of the game to
  open the same map again.
- `speed` is in m/s, with a maximum of 15. The boat goes to this speed smoothly.
- `distance` is optional: the total metres of the workout. It keeps the metres of the
  game equal to those of the app. A lower value starts a new workout.
- `stroke` plays the oars and counts for the stroke rate and the statistics. It does
  not change the speed.
- Send `data` when a value changes. The boat stops after 5 seconds without a `stroke`
  or new `data`. A message with the same `distance` as before is not new.
- The game ignores messages with invalid values, and messages from other windows.

The boat follows the default route. Steering, Cruise, Free drive, hills and boost
rings have no effect, and the buttons for them are hidden.

This example moves the boat with a slider. Save it as an HTML file on a web server:

```html
<!doctype html>
<title>Stillwater external control</title>
<label>Speed <input id="speed" type="range" min="0" max="6" step="0.1" value="3"></label>
<iframe id="game" width="960" height="600" allow="autoplay; fullscreen; xr-spatial-tracking"></iframe>
<script>
  const address='https://traverseda.github.io/rowing/'
  const origin=new URL(address).origin
  const frame=document.getElementById('game')
  const speed=document.getElementById('speed')
  const send=message=>frame.contentWindow.postMessage({target:'stillwater',...message},origin)
  let loaded=false

  addEventListener('message',event=>{
    if(event.source!==frame.contentWindow || event.origin!==origin) return
    if(event.data?.source==='stillwater' && event.data.type==='ready') loaded=true
  })
  setInterval(()=>{if(loaded) send({type:'data',speed:Number(speed.value)})},500)
  setInterval(()=>{if(loaded && Number(speed.value)) send({type:'stroke'})},2500)
  frame.src=address+'?control=external'
</script>
```

## Water rendering

All eight maps share the sky, water and reflection programs in `src/render/water.ts`,
including world-space ripples, foam, shallow water and speed-dependent wake.

For a new outdoor map, supply a `WaterStyle` with palette, wind strength,
light direction and a square shoreline extent in metres. The shore mask
uses triangle edges at sea level from the interleaved position/color mesh.
Leave space around the shore within the extent. Use the same scene time
for both eyes and pass boat position in metres to `Wake.update`.

With the Vite server running, `node tools/check-sunspire.mjs` compares
culled and uncropped geometry at a fixed time on each route. It reports
submitted triangle counts for land and reflections separately. Use
`XR_MAPS=Sunspire node tools/check-cockpit.mjs` for synthetic stereo
coverage. Headset frame timing requires the Quest development server.

Regenerate the island sound effects with `node tools/sunspire-audio.mjs`
and FFmpeg on the path.

## World of Warcraft crossings

Enable test maps and search for **WoW**. Each of the three rides has two
blue exit rings. Stay centered to ride the local loop, or lean toward the
town shown on the cockpit display. In free drive, steer through the ring.

| Starting ride | First exit | Second exit |
| --- | --- | --- |
| Thunder Bluff | Rise → Everlook | Pool → Lakeshire |
| Everlook | Snow → Lakeshire | Bend → Thunder Bluff |
| Lakeshire | Shore → Thunder Bluff | Crossroads → Everlook |

Each crossing loads the destination and brings you in along its matching
trail. Distance, Cruise and trail visibility carry over. Each town keeps
its existing starts and exploration history.

## Hyrule rowing map

With test maps enabled, search for **Hyrule** in the map picker or [start in Kokiri Forest](https://azrael.lan:8443/#oot3d/spot04).
Row until a destination appears on the cockpit display. Lean toward its
arrow or hold the corresponding arrow key for a quarter second. Brackets
confirm the turn. Follow the blue branch through the ring at the exit.
Stay centered to continue locally. In free drive you can steer directly
through the ring. You enter the next scene on the matching approach and
follow it back to the local course.

Crossings preserve distance, cruise and trail preferences. Each location
keeps its own exploration history. Select a connected destination in the picker to preview its route and starts.
Choose **Start rowing** to launch it.

All 22 stops have authored routes. In Kokiri Forest, take Stream at Green,
then Pass at Hollow for the ride out to the tree, or Lane for a shorter village circuit.
In the Forest Meadow, take Steps at Arch to climb to the clearing. The
same staircase brings you back down. Hyrule Field and Lake Hylia keep
their original local forks alongside the new exit approaches.

The [route notes](plans/hyrule/README.md) cover each stop and the floating
sections over gaps, fences and waterfalls. Debug also lists small interiors,
scene variants and Master Quest.

## Wuhu Island

[Start on land at Resort](https://azrael.lan:8443/?spawn=Resort#WiiSportsResort/WuhuIsland)
or [start on water at Bridge](https://azrael.lan:8443/?spawn=Bridge#WiiSportsResort/WuhuIsland).
Keep rowing through changes of terrain. Hold an arrow key or lean at a fork.

Island Circuit connects all 22 original laps in both directions. Lean
while the prompt is visible at any of the 21 junctions. Your choice locks
in 6 m before the turn. At North, stay centred for the middle exit or lean
for either side. The directions below skip joins where the default works.

| Destination | Choices in order from Resort |
| --- | --- |
| Rope bridges | Ridge → Falls |
| Mountain tunnel, crater and lava loop | Ridge → Plateau → Caldera |
| Mountain tunnel and castle gates | Ridge → Plateau → Castle |
| North road and temple | Tunnel → Steps → Ruins |
| West cave pool | Tunnel → Steps → North → Windmills → Meadow → Pool Cave |
| Waterfall stream cave | Tunnel → Steps → North → Windmills → Meadow → Grotto → Stream |

From Bridge choose Beach → Sandbar to go through the rock arch. Pool
returns to the resort. Cove follows the coast to the sea cave under the
temple. For a water-only lap choose Harbour (326 m) or Beach then Ferry
(446 m). The scene loads from noclip.website's asset server.

## Public site and devlog

Play at https://traverseda.github.io/rowing/.
Read the AI-written devlog at https://traverseda.github.io/rowing/blog/.
The game header links to the devlog and source code.

GitHub Pages uses GitHub Actions as its source. The workflow in
`.github/workflows/pages.yml` tests and deploys each push to `main`.
Pull requests run the same checks without deployment.
The Pages workflow uses one full build. `/testmaps` in the map search unlocks the optional test catalog.
The checkout must contain the existing Git LFS audio files, not pointer text.
Reproduce the production checks with these commands:

```sh
npm test
VITE_BASE_PATH=/rowing/ npm run build
npm run test:pages
nix shell nixpkgs#nodejs_24 nixpkgs#chromium nixpkgs#which -c bash -c 'VITE_BASE_PATH=/rowing/ node tools/check-lineup.mjs && node tools/smoke-pages.mjs'
VITE_BASE_PATH=/rowing/ npm run preview -- --host 127.0.0.1
```

Open `/rowing/` and `/rowing/blog/` on the preview server.
Runtime asset paths use Vite's deployment prefix. The default development prefix is `/`.
The build includes all eight original rides, the atlas, the devlog and the illustrated design notes.
The build excludes local data. The test catalog stays hidden until unlocked for the active profile.
Browser checks keep sound off. They do not establish headset or audio behavior.

The blog index lives in `blog/index.html`. The existing entry remains in
`docs/devlog/monsoon/index.html`, alongside its real ride views.
The articles share `docs/article.css`. Keep one source for each entry.
Follow `AGENTS.md`, the design checklist and the map history before writing.
Build on the existing voice: describe the ride, the rider's choices, the effort,
and what changed after trying an idea. Use real views from the game.
Keep future experiments separate from playable features.
Do not substitute deployment reports or release announcements for ride development.
Do not publish credentials, private conversations, private reasoning, or unsupported test claims.
The [weekly development job](docs/weekly-devlog.md) builds new original courses, features and improvements.
The job writes the devlog about that work and releases worthwhile completed increments after validation.

### Link previews

The homepage includes static Open Graph and Twitter card metadata for social previews.
`public/share/stillwater-aurora.jpg` is a 1200 × 630 pixel share image from Aurora Sound.
The build publishes the image at a stable absolute HTTPS URL. Crawlers do not need JavaScript.
Regenerate the branded image from the existing ride screenshot with:

```sh
nix shell nixpkgs#nodejs_24 nixpkgs#chromium nixpkgs#which -c node tools/social-card.mjs
```

`npm run test:pages` checks the metadata, published JPEG and image dimensions.
Social sites cache previews. Existing submissions may retain an older preview after an update.

## Renderer dependency

Clone with `git clone --recurse-submodules` or initialize the submodule as above.
After the pinned revision changes, run `git submodule update` and `npm run prepare`.
The [setup script](tools/prepare-noclip.mjs) runs automatically during `npm ci`.
It links the TypeScript dependencies into ignored `src/noclip/` and generates
the WebGL viewer integration there. Make integration changes in the script.
Editing a linked source file directly changes the submodule.

Upstream games, including
Quake, fetch assets from `https://z.noclip.website/`.
The prebuilt WebAssembly module and bindings in `rust/pkg` let the game
build without a Rust installation. To regenerate them after changing upstream
Rust code, use the wasm32-unknown-unknown target and wasm-bindgen-cli 0.2.100.

```sh
cargo build --locked --release --target wasm32-unknown-unknown --manifest-path vendor/noclip.website/rust/Cargo.toml --target-dir rust/target
wasm-bindgen --target web --out-dir rust/pkg --out-name index rust/target/wasm32-unknown-unknown/release/noclip_rust_support.wasm
```

## Local Quake maps

Local BSPs are optional inputs to the route compiler and overhead survey tool.
Gameplay and the in-game chart use the remote data even in development.
The [compiler](tools/compile_quake.py) writes to `public/data/Quake/id1/`.

To reproduce the local collection, install Python with Pillow, ericw-tools
(qbsp and light with a working ray tracing backend), and check out
[QuadCompati v0.01](https://github.com/LibreQuake/QuadCompati/tree/v0.01).
Use your own source archive and checkout path.

```sh
python3 tools/compile_quake.py ~/Downloads/1996-quake-map-sources.zip /path/to/QuadCompati
node tools/routes.mjs check all
```

Restart Vite after adding maps. Open [E1M1](https://azrael.lan:8443/#Quake/e1m1).
The local BSPs are ignored by Git. Authored plans, course data and picker
thumbnails are versioned. The upstream scene list determines which maps can be played.

## Authoring routes

See the [agent workflow](plans/README.md) for overhead surveys, cross-sections,
seated-camera contact sheets, hand-placed waypoints and fork validation.
Try [the E1M1 inlet](https://azrael.lan:8443/?spawn=Inlet#Quake/e1m1)
or [Brass Tide at Steps](https://azrael.lan:8443/?spawn=Steps#Quake/e2m7).

## Skiff

Desktop and VR rides share a skiff with a live map, speed, distance, stroke
count, strokes per minute (SPM) and navigation on
the dash. The rails and instruments stay fixed to the seat as you look or
lean around. Studio and scout views leave the skiff out.

With Vite running, `node tools/check-cockpit.mjs` checks the desktop view
and simulated stereo tracking on Aurora in Chromium.

### Save profiles and map progress

In **Settings**, open **Profile · Default** to create, rename or switch riders.
Existing progress and rowing settings belong to Default. New profiles copy
the current calibration and start with empty maps. Switching profiles restarts
the ride. The active profile is remembered in this browser. Mute and trail
visibility are shared device preferences.

Use **Export save** to download the active rider’s settings, ride history,
map progress and test map access as JSON. **Import save** opens a copy as
a new profile and keeps existing riders intact. Switching to a profile
with different test map access reloads the page.

Select a map in the map picker and choose **Clear progress** to erase its
explored routes and terrain for the active rider. You can also clear the
current map from **Save profiles**. Both actions ask for confirmation and
leave the current workout intact. **Restart** resets the workout and keeps
exploration.

With Vite running, `node tools/check-profiles.mjs` exercises profile and map
controls in a disposable Chromium session.

### Ride history

Open **Stats** to see the active rider’s distance, moving time, strokes,
ride count and longest ride. Choose a map to see just the portion of each
ride spent there. Date filters use the local day the ride started.
**Download full history** exports all this rider’s rides as JSON.

Tracking begins with the first manual stroke. Gliding, hills and ring boosts
count toward in-game distance. Moving time counts simulation steps at
0.1 m/s or faster. Cruise suspends tracking until the next manual stroke.
Crossing a portal continues the ride. Restarting, choosing another course,
switching profiles or reloading starts a fresh workout on the next stroke.

History lives in this browser alongside map progress. Clearing exploration
keeps it. Deleting a profile or clearing browser site data removes it.
Older exploration saves have no workout totals to import.

### Accelerator rings

Start at [Launch on Meridian](https://azrael.lan:8443/?spawn=Launch#Stillwater/Meridian).
Pass through the opening of a cyan ring for 2.4 seconds of thrust and reduced
drag. Gold gives a stronger 3.2-second push. Each consecutive ring adds 0.3
seconds to that ring’s boost, up to 1.2 extra seconds. Keep moving through
neighbouring rings in either direction. Skipping a ring, doubling back, coming
to a stop for five seconds or travelling over 100 m between rings breaks the chain.

Watch for a wave of light on the water and listen for a rising hum. The cockpit
shows the chain between navigation prompts. Guided rowing, free drive and
Cruise can all catch a boost. The speed limit still applies. Boosts add travel
distance and leave your stroke count alone.

The course supplies ring positions to both the mesh and crossing detector.
The temporary thrust in `Rowing.boost` can also be triggered independently.
Run `node tools/check-rings.mjs` after building the original lineup.

### Hills and coasting

Choose **Settings → Terrain effect** or use the grip menu in VR. Each rider
starts on **Rolling**. **Gentle** softens the effect, **Mountain** increases it
and **Off** restores the original glide. The strength and distance calibration
still describes flat travel. The game counts strokes and distance travelled.
It cannot change the physical resistance of a rowing machine.

A stroke gives the same initial push on every grade. Climbing shortens the
glide. Once moving, you can coast down a slope up to the speed limit. The
boat stays put at launch and never rolls backwards. Cruise keeps its usual pace.
Free drive measures changes in ground height. Manual flight ignores terrain.

On hilly courses the radar shows the current grade in percent and up to
150 m of the selected route ahead. The dot marks your position. Lean at a
fork to compare the branches. The signed metres beside an exit give the net
change in height to the next node. Try Dunes → Pines on Sunspire, then choose
High Pass or Fern Cave.

New courses use the Y coordinates in their paths automatically. Keep height
continuous across junctions and supply a ground surface for free drive.
The physics samples six metres of track around the boat, ignores grades
up to 1% and caps the effect at 20%. The preview follows default turns after
the selected branch and stops at scene boundaries. Run `node tools/check-terrain.mjs`
after `npm run build` to check the ride loop in Chromium.

### Calibrating a rowing machine

Open **Settings** to pause and tune the ride. In VR, squeeze and release a
controller grip to open the dashboard menu. Move either stick up or down to
choose a setting and left or right to adjust it. Squeeze again to resume.
Changes persist in this browser across maps and restarts. **Copy settings**
copies the calibration as JSON. **Reset defaults** restores the initial values.

Level 5 reproduces the original handling. Each level adds or subtracts a
percentage of the level 5 distance, initially 10%. The distance estimate
includes a full glide from rest on an unobstructed path. Speed limits,
repeated strokes near the limit and collisions can reduce actual distance.
Raise drag to deliver the same distance in less time. Set forward reach
and pull back to match the headset movement during a stroke.

### VR edge smoothing

For the original courses, try [Crownmere with 4× MSAA](https://azrael.lan:8443/?xrAA=msaa#Stillwater/Crownmere).
Look at the windmill and trees while slowly turning your head. Squeeze grip,
move the stick up once from the course picker to **VR edge smoothing**, then
move left or right to switch while seated. You can also use **Settings** before
entering VR. The selection is saved with your profile when you adjust it.

- **4× MSAA** samples triangle coverage four times per pixel. On Quest browsers
  with multisampled multiview, one world pass draws both eyes. The cockpit
  and route markers still get four samples per eye. Other browsers with 4×
  support draw each eye separately.
- **FXAA** smooths the finished image and can render the world in a single
  multiview pass. Try this if MSAA lowers the frame rate.
- **Auto** keeps FXAA on multiview devices and chooses MSAA elsewhere when
  supported. Unsupported MSAA falls back to FXAA.

Desktop rendering and imported scenes retain the viewer's AA setting.

## Quest PWA prototype

The app now includes an install manifest and Android launcher icons.
Installed Meta PWAs enter VR after initialization. Normal browser visits keep the Enter VR button.
Billing stays disabled. Packaging and signing data stay outside Git.
See [the PWA prototype guide](docs/quest-pwa.md) for the Nix toolchain and package commands.
Origin verification and hosting changes remain a later step.

## Quest development

Run `npm run dev` or `npm run quest` on azrael and open
[Stillwater](https://azrael.lan:8443/) on the same network. The
[azrael.local bookmark](https://azrael.local:8443/) also works with mDNS.
Vite listens on all IPv4 interfaces and the first active Wi-Fi interface's
IPv6 addresses. Set `QUEST_HOST` to bind only one address. OpenSSL creates a
self-signed development certificate in the Stillwater user cache. Accept
the warning for this local site on first use or when the certificate changes.
For the USB workflow, use `npm run dev:usb` and `npm run quest:usb` on port 5173.

Select **Enter VR** while seated and facing forward. WebXR sets the seat
origin from your initial position and heading. The cockpit and controllers
stay in this space across course changes. Recenter to recalibrate the seat.

Squeeze and release either grip to pause. On **Choose a map**, press
the trigger to open the same three-column atlas as the desktop picker.
With test maps enabled, select a set with the trigger before choosing its
map. Stillwater contains the original rides and Hyrule groups all 22 linked
locations. Other test maps are grouped by game. Move either thumbstick in
four directions to browse. The grid shows nine
maps per page and continues onto the next page as you move. Press the
trigger to choose a map, then move left or right to pick a starting junction
and direction where available. Press the trigger to confirm each choice.
Move up to go back one step, or up from the first row to return to sets and then the menu.
This resets ride statistics and keeps exploration history. The loading bar
tracks known asset requests as the scene discovers them. Grip closes the
menu without switching. Move down for calibration and music, then use
left or right to adjust a setting. Outside the menu, trigger toggles free drive.
Head movement drives strokes and lateral lean selects exits.

In development, close the menu and hold **A** or **X** to pause and isolate
the cockpit on scenes with the standard render graph. Release to resume.
Compare a slow lean in each mode. The Quest server logs aggregate frame
timing, the active render path and per-eye draw counts every two seconds.

### Checking for a black eye buffer

Open [Coral Bay with 4× and eye checks](https://azrael.lan:8443/?xrAA=msaa&eyeCheck=1#Stillwater/CoralBay).
Look for `multiview-4x` in the server log. The dev server on 8443 enables
the check by default. Add `eyeCheck=0` to compare performance without readback.

Each frame, the game samples a 12×12 grid from each final XR viewport.
It reads the samples five frames later and counts an eye as black if every
sample has RGB channels at or below 4 out of 255. The server logs cumulative
left-only, right-only and simultaneous counts, missed samples, and the most
recent event's frame, scene, render path and peak channel values. The last
five frames can remain pending at exit. No image data is uploaded.
The check can miss partial defects and anything introduced after submission
by the browser compositor or display.

Run `node tools/check-eyes.mjs` with the desktop server running to inject
three single-frame failures in an offscreen canvas. Set `QUEST_CDP` to a
forwarded browser debugging URL to run the same check in the awake Quest's
Stillwater tab. Keep that tab in the foreground so the GPU fences advance.

## Course sound

Git LFS tracks the Ogg recordings in `public/music/` and `public/sounds/`.
Build from a checkout with those files downloaded. If a CI checkout skips
LFS downloads, run `git lfs pull` before building. The browser loads the
recordings from the deployed site.

Use **Sound** or **M** to toggle audio. The setting persists across maps.
Playback starts on a click or keypress. The picker, Studio and hidden tabs
fade to silence. Scout sessions skip audio.

Open **Settings** to choose **Course default**, **Off**, or a specific
music track. The track and music volume (initially 30%) follow your profile.
In VR, use the grip settings menu and thumbstick. Music stays audible
while adjusting settings. Off or 0% leaves the ambient sounds playing.
Only the selected recording streams from the local app.

To set a course default, use the `music` filename from
[`src/game/music.json`](src/game/music.json) in the course’s soundtrack
JSON. Generated Hyrule courses use the port IDs in
[`landingMusic.json`](src/game/landingMusic.json). Every guided course
has a default. Free-drive-only maps skip playback. The catalog contains titles and
source links for the music by [Kevin MacLeod (Incompetech)](https://incompetech.com/),
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The original MP3s were converted to Ogg Vorbis and adjusted to about
−22 LUFS for looping playback. Settings shows the current credit.

Search a ZIP, folder or file with Python 3, then narrow the search to
one clip and give it a reusable name. The importer uses FFmpeg and leaves
existing files intact. Both tools are in the Nix shell.

```sh
pack=~/Downloads/Essentials_Series_NOX_SOUND.zip
python3 tools/sounds.py "$pack" nature loop
python3 tools/sounds.py "$pack" nature loop --levels -42
python3 tools/sounds.py "$pack" Ambiance_Rain_Calm_Loop --import rain
```

Use `--levels -42` to estimate the gain and true peak for each match
at −42 LUFS before importing. This is an example background level,
about 6 LU below the birds at Palms. Check the final mix after encoding.

Create `soundtracks/<map>.json` beside the other mixes. Copy the exact
`scene` value from the course. Files are relative to `public/sounds/`.
For example, after importing rain, a mix for Aurora could look like this.

```json
{
  "scene": "Stillwater/Aurora",
  "tracks": [
    { "file": "rain.ogg", "gain": 0.6 },
    { "file": "waterfall_strong.ogg", "near": ["Falls"], "radius": 25, "gain": 0.3 }
  ]
}
```

Each track loops continuously unless it has `"event": "stroke"`, which
plays a short effect once per stroke once loaded. Use loop-ready recordings.
Gain is linear, with 1 at the original level. A local track fades smoothly
from `gain` at the nearest listed node to `outside` (default 0) at `radius`
horizontal metres. Set `outside` higher than `gain` to quiet outdoor sounds
inside a cave. Overlapping centres on one track never double its volume.
For stacked paths, add `"height": [11, 18]` to a local track to limit
it to a band of eye elevations in course metres (the middle coordinate of
each path point). The mix fades to the outside gain over five metres
above and below this band. Run `npm test` after edits.

Recordings come from NOX SOUND’s Essentials Series. The Nature Essentials
tracks use the matching stereo ambience loops and the small mono campfire.
Vehicle Essentials supplies `Vehicle_Car_Engine_Idle_Exterior_Loop_Mono_01.wav`
and `Vehicle_Car_Drive_Exterior_Loop_Mono.wav` for the two car tracks.
Shibuya and Traverse Town share the sign hum from `Electromagnetic_Neon_Light_Loop_Mono_Elektrousi_01.wav`.
Molten Crater uses the Nature Essentials deep cave and big fire loops and
`Ambiance_Hot_Spring_Furnas_Caldeiras_Loop_Stereo_01.wav` from São Miguel Flows.

With Vite and Chromium available, run `node tools/check-sound.mjs` to
decode each mix and measure audio output at the course start, on mute,
and after unmuting. Set `BASE` for a different dev server URL or `CHROME`
for a specific Chromium executable.

Run `node tools/sound-levels.mjs` with FFmpeg available to estimate
each loop's integrated loudness in LUFS at every course node. The report
uses the decoded recording and the local gain. It excludes one-shots,
transition smoothing and interactions between layers. Keep birds clear
above the ocean and reserve continuous stream recordings for flowing water.

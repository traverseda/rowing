# Stillwater map history

Alex authorizes a fresh AI development session every week, starting 2 January 2027. Continue the planned game development: create original courses, develop useful features, improve rides and explore connected regions. Each session chooses a meaningful next increment from this history and the current code. A new manual commission is not required. Release worthwhile completed work after validation, then document the actual development in the illustrated devlog. Do not substitute an editorial update for implementation.

Read this alongside the [live route atlas](http://127.0.0.1:5173/docs/maps.html) and [illustrated notes on views from the boat](vistas/index.html). Keep this file current when a map changes or Alex gives feedback. See the [weekly development procedure](weekly-devlog.md) for scheduling, scope and release gates.

## December 2026 · Hyrule test routes

Alex found routes crossing fences and brickwork beside openings, a missed
bridge and misleading forks. The [review register](../plans/hyrule/README.md)
tracks the 22 test scenes separately from the original rides. On the Field
approach to Lake Hylia, the distant spawn was behind two spiked fences.
Moving the crossing to the first gate let the ride follow the slope without
two jumps. Check new routes from above, from the seat and from behind.
Inspect the available turns from each approach, including reverse travel.

## Creative direction

Use the [design checklist](design-checklist.md) and [junction register](junctions.md) to track what each name promises and which approaches still need seated review.

Stillwater is for fitness and exploration. Alex noticed that most rides have been on water. Give land routes more room in the next commissions. Roads, switchbacks, forest trails and city streets can all be ridden with the rowing machine today. Let the terrain suggest where to push and where to recover. Bike input is planned once a cadence sensor is available.

You have latitude to change the game to serve the experience. A commission might produce one map, a new feature that makes an unfamiliar kind of journey possible, or several regions in one traversable world. Change course logic, rendering, sound, the cockpit, navigation or authoring tools where the idea warrants it. Extend a shared system when useful. Existing templates, the current lineup size and the number of forks on another map are all negotiable.

**Linked like Hyrule** means that the rider can leave one playable map for another during a continuous trip. Give each region its own reasons to linger. A rider might follow a tug upstream from a working port, cross into a flooded quarry, then find a tunnel that comes out behind the port. Make the exits legible from the boat and let the rider stay local. A picker alone cannot deliver that trip.

Study the [existing crossing experience](../README.md#hyrule-rowing-map), [itineraries](../src/game/hyrule.ts) and [scene handoff](../src/main.ts). Generalize the scene-specific lookup when building an original network. Preserve distance, Cruise and trail preferences across crossings and exploration per location. Test entering from each side, returning, staying local, free drive and arriving facing along the matching path. These are future possibilities. The eight original courses below currently launch independently.

## What Alex noticed

- 2026-12-22 · Alex wants room between destinations and names that ring true. Naming the route first is fine. If a place doesn't earn its name, rename it or rethink the scene. Coral Bay's inland Marina became East Avenue and Airfield became North Shore. We kept space around those roads and cleared two lots to give the Foundry and Radio approaches a view. Twenty sites across the eight rides gained scenery. The [register](junctions.md) records the desktop views checked so far. Keep saved IDs independent of the displayed names.

- 2026-12-22 · Alex looked for an airfield on the Airfield route in Coral Bay. The junction has a name but no runway, hangar or aircraft. Check what a rider can actually recognise on approach from each direction when naming a place.

- 2026-12-22 · Alex spotted double buoy trails and clarified the rule for every course. Row either way along the same route, draw one row of buoys and count the route once. The chart and both renderers now share one list of paths. Finishing the return trip can still unlock the other landing. Sunspire and older circuits now offer reverse departures over the original geometry. Coming into Pier from Marina, stay centred for the middle branch or lean for either side.
- 2026-12-22 · Alex reported that the left-eye flicker and brief blackouts on the Quest 2 were fixed after testing Coral Bay with single-pass multiview and 4× MSAA. The ride felt “pretty solid.” Use Cabana through Surfside toward Dunes to check future rendering changes, both on first load and farther along the route.
- 2026-12-22 · Alex liked the working lock proposed in the dev log and thinks the current approach could support roughly 30 maps, with no target count in mind. Look for shared features that make individual places more rewarding to explore.
- Early Sunspire was a collection of little loops. Alex wanted inland exploration, connected towns, caves and mountain routes. A fork earns its place when the two choices take you somewhere meaningfully different.
- Riding along streets was fun. Coral Bay's straight lines felt repetitive, and its beachfront was invisible from the old start. Show the central attraction in the first glance. A deliberate straight run can still work, as in Meridian.
- Alex singled out Aurora Sound's vistas. Watch how the view opens as the boat moves. A bridge pier can hide a valley until the last moment. A technically steerable cave exit can still point the rider at a wall.
- Systematic design risks repeating the same ride. Use generators to build what you designed, measure it and check clearances. Make the big geographic and navigational decisions by hand.

## Course log · 2026-12-22

Distances sum the authored paths once, independent of the default Cruise itinerary. The order here follows development.

| Course and start | Route structure | What the rider sees and does |
| --- | --- | --- |
| Sunspire Island · South Quay · 7.39 km | Multi-level resort roads with a coastal route and inland crossings | At Quay choose West Reach or Old Town. From Pines climb toward the observatory or slip into Fern Cave beneath the ridge. |
| Coral Bay · Cabana · 6.81 km | Offset street grid with a curved beachfront connected at both ends | Hotels on one side and surf on the other. Turn inland among the boulevards or take a ramp to the harbor. Moving the start from Marina fixed the missing beach. |
| Aurora Sound · Haven · 5.35 km | Three fjord valleys converge on an inner sound | Warm cabins under a rail arch, then a widening view into blue twilight. Look for the ice and sea cave on the way back. |
| Copper Narrows · Prospect Bend · 5.01 km | Folded river with one shared throat at The Neck | A sandstone arch frames the first bend. The return exposes the backs of the mesas. Side cuts change the ride home. Removed a redundant perimeter route. |
| Lantern Gardens · Festival · 4.26 km | Staggered chain of intimate ponds with a long temple excursion | Start among floating lights and blossom trees. Dropped the opening gate because other rides already started under arches or rings. |
| Crownmere · Mill · 4.92 km | Castle moat with a western tributary and outer loch | Start in open pasture by the windmill. Choose a close circuit of the keep or a long exposed crossing to the north shore. |
| Meridian Station · Launch · 4.92 km | Long diagonal accelerator intersected by angular transfers | Follow the growing hoops under a ringed planet. Break away into open water among solar arrays. |
| Monsoon Market · Market · 4.17 km | Four river mouths opening onto a shared crescent bay, with narrow crosscuts inland | Row between striped produce stalls in the rain. Leave through western mangroves, cross among sails, then come back past the eastern limestone towers. The open bay lets you pick your return river. |


Frostwater Lake, Ember Aqueduct and Tidal Vault were retired as testing demos. Wuhu and Vice City were useful reference courses for scale and connectivity. Keep original releases independent of third-party assets and layouts.

### Map picker · 2026-12-22

Each original ride has a paragraph in its `flavour` field, shared by the picker and route atlas. Alex preferred the dev log’s focus on the idea behind the ride to the first draft’s fictional anecdotes. For future originals, describe what it feels like to follow the route and mention climbs, coasting or level stretches where useful. Monsoon is about finding your way back after losing sight of the market. Test maps keep their existing previews.

## Starting the next commission

Look at the newest ride and the closest older relative. Hide the names and colors on the atlas mentally. Could you recognize the new route by its shape, or by a decision the rider makes halfway through? If the proposed journey still sounds like a previous one, rethink how places connect. For instance, another wet tropical map with a different sky would still have to distinguish itself from Monsoon's choice of return rivers.

Sketch the first sightline, a later surprise and the trip home. Try the view from the seat in Vite before polishing the scenery. Change the plan if a better idea emerges. Avoid turning these prompts into a fixed recipe.

For a new course, check the picker, spawns, chart, thumbnail, soundtrack and [atlas](maps.html). Review the lineup expectations in [region tests](../tests/regions.test.ts), [turn checks](../tools/check-coral.mjs) and [production smoke test](../tools/check-lineup.mjs). See the [README](../README.md#stillwater-courses) for commands. Verify both travel directions, Cruise, steering clearance and stereo. Measure on Quest 2 when available and distinguish browser checks from hardware frame rates.

Append a dated entry with the journey, its nearest comparison, what changed after riding it and any feedback. Separate Alex's observations from your own. Leave a concrete question or opportunity for the next session when one comes up.

## Ongoing development · 2026-12-22

### Scenery and junctions · 2026-12-22

Alex spotted flicker near Clocktower and rough shadows and exposed foundations on the Mill Pond approach. At a Sunspire fork the roads now share a seam until they pull apart. The kerb follows the outside edge. Coral Bay gives buildings room at corners and ends the planks on a landing. The other fixes include removing hidden faces in the mangroves, separating the panels and beams on Meridian and adjusting the gate banners and trees.

Alex then caught a striped patch of asphalt on the water at Shipyard looking towards Foundry. The first check compared different faces and missed a face drawn over its own reflection. Coral Bay now ends the road at the foot of each ramp. All maps omit triangles that pack flat onto the reflection plane.

Run `node tools/check-overlaps.mjs --details` to locate differently coloured overlaps and faces coincident with their own reflections after packing. It cannot catch every near miss. Check the view from the seat in motion too, particularly shadows on steep banks. The new shadow filter still needs a Quest 2 performance check.

### Meridian accelerator · implemented 2026-12-22

Alex expected the rings to do something when crossed. All 14 now give a short push with reduced drag. A wave of light spreads across the water and a rising two-note hum follows the crossing. Passing through adjacent rings in sequence extends the glide. The three gold rings give the strongest push just before Core, where the rider can leave the straight for the solar arrays.

The shared rowing engine can apply temporary thrust without counting a stroke. Future experiments could use it for a current or a tailwind. Ask whether the boosts leave enough time to read the next fork in the headset.

Alex wants room for new features to keep both the rides and the dev log fresh. Introduce them when they suit a place, then revisit them as rider feedback comes in. Some commissions can explore what existing features already make possible.

Ideas to try include a train crossing Aurora’s railway bridge, a tug the rider can follow through Monsoon Market, and the sound of rain changing as the boat slips under cover. For a dev log, show the moment from the seat and explain what changed after trying it. These are possibilities for future work.

### Terrain and effort · implemented 2026-12-22

Alex wanted a choice between harder climbs and downhill recovery. Guided rides now read the slope from the course paths and free drive measures the ground covered. Flat water retains the original glide. Rolling is the initial setting, with Off, Gentle and Mountain available per rider.

At Pines on Sunspire, High Pass rises 17 m to the next junction while Fern Cave ends at the same height as Pines. The elevation preview follows the selected branch. Browser checks covered the climb from Pines, the descent from Summit toward Meadow, and switching back to level handling. Rider feedback and a physical Quest 2 test are still open.

For future routes, consider where a rider can carry momentum over the crest and where they need time to read the next fork. Try a short steep climb beside a longer gentle way up. A lock lift would move the boat vertically without rowing along a slope, so keep lift motion separate from course grade.

## Series notebook · proposed December 2026

Alex welcomes plans spanning multiple releases, including a series that develops one feature in different ways. Keep the creative direction flexible. The [December dev log](devlog/monsoon/index.html) introduces **The Lock Flight** as a proposal. No lock or linked original region has shipped yet.

- **Low Wharf** could introduce a working lock among wharves and cranes. Prototype a slow lift with a stable horizon and a view that opens above the gate. Try both directions seated. Keep a local route available for an uninterrupted workout.
- **Slate Cut** could reuse the lock to enter a flooded quarry with galleries at different levels. Test whether the rider can tell where a crossing leads and find the way back without the chart.
- **High Water** could take the route onto a hillside aqueduct and reservoir. Make the cranes from the first ride visible far below. Check that the view rewards the climb even when the regions load separately.

See whether the lock feels comfortable and worth the wait before committing to the series. Future projects can pursue another feature, an unrelated standalone ride or a different connected world.

### Retired water experiments · 2026-12-22

Alex asked to remove Glass Tarn and the standalone Sierra Water trial. The adapted water missed the look of the reference, and the original renderer still disappointed in the headset. At rest on Quest 2 it delivered about 35–36 frames per second in a 90 Hz session. The eight earlier rides retain their own water.

### Wuhu Island steering · 2026-12-22

Alex reported long stretches with no steering on Island Circuit. The old laps forced riders through ten merges. All 21 junctions now offer turns from every direction, with a centre choice at North. The longest gap between choices fell from about 1.39 km to 560 m. The original paths and exploration keys are unchanged. Check the tight turns in the headset, especially where Steps and Ruins share the approach to North.

### Hyrule route review · 2026-12-23

Alex caught the infield entry at Lon Lon Ranch and the approach to Ganon’s Castle after the first review. At the ranch the rider now slips through the arch and jumps out. At the castle the line follows the pink bridge from the near bank. Comparing the unmarked ground with the route revealed stairs hidden under Goron City’s galleries and a road between the fences on the way to Gerudo Valley. The [second pass](../plans/hyrule/README.md#visual-review-register) records all 22 maps and the remaining climbs. Check them in the headset before judging comfort.

### Dev log continuity · 2026-12-26

The Monsoon entry now compares its return rivers with Cabana's beachfront bearing and the view through Aurora's railway arch. The illustrations reuse real seated views from the design notes. The entry keeps The Lock Flight as a proposal and distinguishes a resting lift from the existing terrain effect. This is an editorial update, not a new ride or new rider feedback. Continue the existing entry and its experiments rather than replacing the dev log with release announcements.

### The phone view at Haven · 2027-01-02

A phone rider reported that the top buttons occupied too much of the full-screen view (GitHub #3). In desktop Chromium at 890 × 453, the old header crossed the railway at Haven. The compact header leaves the track visible and the course picker one tap away. The [seated comparison and reverse approach](devlog/pocket-helm/index.html) show the same geometry in both directions. The atlas, effort and branches are unchanged. This is a browser observation, not new feedback from Alex. Reach during a real workout remains to be checked.

### The road to North · 2026-12-23

At North the two signs offered a choice before there was anything to choose. Steps and Ruins followed the same road for 31 m. Now there’s one approach and the fork at Terrace marks the start of the climb. All 22 laps still work. The old exploration records carry over to both pieces of road.

The [review of the other 30 rides](route-review.md) also turned up a cave wall across the Monastery approach on Sunspire, a projecting ice arch in Aurora Sound, a reversed choice on Double Crossing and closed doors across two of the indoor rides. The static maps missed those doors. The viewer now leaves the passages open where moving scenery would block the seat.

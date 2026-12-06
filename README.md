
# Everennia

Browser-based, Brotato-style survivor MVP. No build step or external dependencies.

## Run

1. Open `index.html` in a modern desktop or mobile browser.
2. Complete the interactive training sandbox; the main archive stays locked until every tutorial action is done.
3. Use WASD or tap/click the field to move. Hold Space/ATTACK to fire, use Shift/DASH to evade, and E/PICKUP near drops or the purify shrine. MENU opens archive, crafting, attunement, help, settings, and save tools.

Direct `file://` opening supports the game and PNG assets. Browsers block `fetch()` for local JSON on `file://`, so VFX use a safe procedural effect fallback there. For parsed VFX manifests, sprite-sheet clipping, and frame timings, serve the repository on localhost, for example:

```powershell
py -m http.server 8000
```

Then open `http://localhost:8000`.

## Test checklist

- [ ] Complete the tutorial from a fresh browser profile; verify its step is saved independently and cannot be bypassed by importing a save.
- [ ] Collect the three tutorial materials, place them into the craft slots, craft the Ember Sigil, attune it beside the Ember Charm, trigger the dummy attack, and inspect the sample ledger.
- [ ] Start an expedition; move, attack, dash, and pick up a weapon/material. Verify its Raven icon and auto-equip behavior.
- [ ] Take enough hits to die; verify checkpoint respawn and temporary entropy at 3, 6, and 9 deaths. Purify at the shrine and clear three biomes to verify entropy decay.
- [ ] Gain a level or clear a biome; choose a permanent mutation and confirm its exact values in the ledger. Test the shard-disabled state, explicit respec confirmation, and successful respec.
- [ ] At the hub, combine each known recipe; try an unknown set and verify the failure effect does not consume materials. Check the Fire synergy and verify attunement cannot change mid-run.
- [ ] Start multiple biomes; verify the stored seed, three modifiers, and no repeated exact modifier combination. Check each modifier's associated mechanic and visual.
- [ ] Export a save and verify the “Uploading save file to device” status. Import valid JSON, confirm overwrite, then reject malformed JSON.
- [ ] At a narrow/mobile viewport, test tap movement, PICKUP, DASH, ATTACK, and MENU.
- [ ] On localhost, verify VFX manifests and recipes parse and sprite sheets animate by frame metadata; on `file://`, verify the fallback keeps gameplay working.

## Asset notes

- The Beginning Fields static map render, Soldier sheets, Blood Monster_A/Demon_A sheets, Raven `fb*.png` icons, Flat Theme controls/slots, and supplied VFX are loaded from `qwen_assets_packs`.
- VFX definitions use each effect's `manifest.json` and `recipe.json` at runtime when served over HTTP(S). Active effects are capped at 50; projectile and particle arrays are fixed-size reusable pools.
- Tutorial-only test dummy and portal/shrine geometry are drawn with the game canvas using the blue/purple/light-grey palette; no external art or downloads are used.
- The requested status-emote, wind-updraft, and some optional VFX variants are not needed by the implemented mechanics. Local-file VFX metadata fetch is unavailable by browser security design, so the documented fallback is used until the game is served locally.

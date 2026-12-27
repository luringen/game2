# Lounge materials

The three square PNG paintings are the source art. The game loads WebP files only.

| Source | Source pixels | Baked pixels | Use |
| --- | --- | --- | --- |
| night-oak.png | 1254 × 1254 | 2048 × 2048 | Twelve plank samples for the deck, parquet and range |
| mariner.png | 1254 × 1254 | 2048 × 2048 | Compass carpet, dyed separately for the practice room |
| gilt.png | 1254 × 1254 | 2048 × 2048 | Four carved trim bands and sail embroidery |
| Campaign dockyard and rigging atlases | 2048 × 2048 and 1008 × 1008 crops | 1536 × 1536 | Wave and foam masks in the red and green channels of wake.webp |
| moonrise.png | 1902 × 827 | 1902 × 827 | Supplied Dreadwake panorama for the lobby screens, encoded separately as moonrise.webp |

Run `node tools/bake_campaign_sr.cjs img/ship lounge` from the repository root with Chrome and playwright-core available. This learns subpixel detail from each painting for the three `-sr.webp` files and packs the wake separately. It reads the Campaign atlases without modifying them.

The ship pass binds a single four-layer sRGB array with mipmaps. Layers are 1536 × 1536 on desktop or 1024 × 1024 on devices reporting at most 4 GiB of memory. The board and trim cuts in `js/lounge-finish.js` and `js/lounge-mesh.js` use the original 1254-pixel layout.

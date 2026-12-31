# Lounge materials

The three square PNG paintings are the source art. The game loads WebP files only.

| Source | Source pixels | Baked pixels | Use |
| --- | --- | --- | --- |
| night-oak.png | 1254 × 1254 | 2048 × 2048 | Twelve plank samples for the deck, parquet and range |
| mariner.png | 1254 × 1254 | 2048 × 2048 | Compass carpet, dyed separately for the practice room |
| gilt.png | 1254 × 1254 | 2048 × 2048 | Four carved trim bands and sail embroidery |
| Campaign dockyard and rigging atlases | 2048 × 2048 and 1008 × 1008 crops | 2048 × 2048 | The red channel of wake.webp keeps the wave mask at source size. The green channel resamples the smaller foam mask to the same grid. |
| moonrise.png | 1902 × 827 | 1902 × 827 | Supplied Dreadwake panorama for the lobby screens, encoded separately as moonrise.webp |

Run `node tools/bake_campaign_sr.cjs img/ship lounge` from the repository root with Chrome and playwright-core available. This learns subpixel detail from each painting for the three `-sr.webp` files and packs the wake separately. It reads the Campaign atlases without modifying them.

The ship pass binds one four-layer 2048 × 2048 sRGB array with 12 mip levels. The board and trim cuts in `js/lounge-finish.js` and `js/lounge-mesh.js` use the original 1254-pixel layout. The smaller prop maps and the panorama keep their source dimensions. The shadow and lighting buffers retain their own resolutions.

Run `node tools/bake_campaign_sr.cjs img/ship lounge wake` to repack only the two masks. The three paintings retain the existing detail reconstruction from their 1254-pixel sources. The lobby and practice room share these materials. The three legacy teak maps upload once when the moored or match deck is first prepared.

# Art and rendering

The camera looks along the positive Z axis, so the beach is on the player's left. A block covers 48 metres and the street markings repeat every two blocks. Building and road dimensions share world units. Obstacle placement and collision timing are independent of the street layout.

## Runner

[runner.glb](../public/art/runner.glb) contains one skinned mesh named `Suit` with 21 joints, 18,707 vertices and 37,135 triangles. The model uses a smooth mask, a shaped neck, closed hands and an athletic silhouette. The game computes vertex normals when loading the mesh. [RunnerRig.js](../src/game/RunnerRig.js) drives bone poses, stride timing and sole clearance. [Suit.js](../src/game/Suit.js) adds the trainers and shades the suit in its bind pose, keeping the crest and seams attached to the moving body.

The starting mesh, shape targets, joint locations and skin weights come from the [MakeHuman community's MPFB asset collection](https://github.com/makehumancommunity/mpfb2/tree/0bf1118c5918b60c6f86c7ad7f05fa3cf1012613/src/mpfb/data). The [asset licence](https://github.com/makehumancommunity/mpfb2/blob/0bf1118c5918b60c6f86c7ad7f05fa3cf1012613/LICENSE.md#c-the-license-for-the-bundled-assets) is [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The GLB includes adapted geometry and a reduced skeleton.

| Source inside the pinned data directory | Use |
| --- | --- |
| `3dobjs/base.obj` | HM08 body topology |
| `targets/macrodetails/` | Young adult male shape, muscular build and proportions |
| `rigs/standard/rig.game_engine.json` | Joint locations and hierarchy |
| `rigs/standard/weights.game_engine.json` | Skin influences, remapped to the game mesh with up to four joints per vertex |

## World textures

The following images are [CC0 assets from Poly Haven](https://polyhaven.com/license). They are stored locally in [public/art](../public/art/). Colour maps and skies use sRGB. Normal maps use linear data.

| Files | Original work | Conversion |
| --- | --- | --- |
| `asphalt.webp`, `asphalt-normal.webp` | [Asphalt 01](https://polyhaven.com/a/asphalt_01) by Charlotte Baglioni and Dario Barresi | 1K diffuse and OpenGL normal maps encoded as WebP |
| `plaster.webp`, `plaster-normal.webp` | [White Plaster Rough 01](https://polyhaven.com/a/white_plaster_rough_01) by Rob Tuytel | 1K diffuse and OpenGL normal maps encoded as WebP |
| `pacific.webp` | [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) by Greg Zaal and Jarod Guest | Tone-mapped panorama resized to 3072 × 1536 and encoded as WebP |
| `sunset.webp` | [Qwantani Sunset Pure Sky](https://polyhaven.com/a/qwantani_sunset_puresky) by Greg Zaal and Jarod Guest | Tone-mapped panorama resized to 3072 × 1536 and encoded as WebP |

The city, shop interiors, Ferris wheel, vegetation, ocean, road wear, traffic, pickup cans and particles are built in code. The game captures the lit street at two times of day for reflections on the runner. The full renderer draws a second, low-resolution view of the road's surroundings for the wet asphalt.

## Type and interface

[Barlow](https://github.com/jpt/barlow) and Barlow Condensed are by the Barlow Project Authors. The Latin WOFF2 files from Google Fonts and the [SIL Open Font License 1.1](../public/fonts/OFL.txt) are included locally. The [title artwork](../public/art/title.svg) is drawn with SVG paths. The game is an unofficial fan project. Pepsi and Pepsiman belong to their respective rights holders.

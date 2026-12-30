# Afterglow • people and assets

Sixteen rigged 3D avatars from the [Microsoft Rocketbox library](https://github.com/microsoft/Microsoft-Rocketbox) were converted from [Avatar Studio](https://github.com/memoriesrohit/avatar-studio/tree/2fd9ec82fbe1613d40ae38aadcca3f410725f740/models). See actors.mjs for the exact GLB filenames. The included asset contains simplified meshes, joint influences, baked smiles, animated eyelid and jaw targets and 2,048 × 1,536 colour atlases with matching half-size normal maps. The performance animation is procedural. No motion clips are required.

## Surface materials

The following 1K JPG sets are by ambientCG and released under [CC0](https://docs.ambientcg.com/license/). The colour and OpenGL normal maps are distributed as eight WebP files under `assets/surfaces`. They are embedded in the player and used in the film. No network access is needed to load them.

| Source | Local name | Use |
| --- | --- | --- |
| [Metal010](https://ambientcg.com/a/Metal010) | metal | Controller grain, brushed trim and treads |
| [Marble016](https://ambientcg.com/a/Marble016) | stone | Bar counter and tabletops |
| [Leather026](https://ambientcg.com/a/Leather026) | leather | Lounge upholstery |
| [WoodFloor016](https://ambientcg.com/a/WoodFloor016) | wood | Parquet on the dance floor and gallery |

To reproduce, extract the Color and NormalGL JPGs from the 1K-JPG downloads. With Sharp, multiply the colour channels by 1.30 for metal, 1.63 for stone, 6.60 for leather and 1.45 for wood. Encode colour at WebP quality 93. Keep normals linear and encode at quality 94 with the `-n` suffix. All maps use effort 4.

Google Images searches for CDJ-3000 and DJM-A9 hardware informed the raised displays, key spacing, jog bezels, channel strips and fader scales. All lettering, brand marks and illustrated labels in this project are original. Equipment photographs are visual references only. The two-channel layout and dimensions are specific to Afterglow.

# Third-party notices

## Microsoft Rocketbox Avatar Library

The characters in `models/` and their animations are derived from the Microsoft Rocketbox Avatar Library (https://github.com/microsoft/Microsoft-Rocketbox), used under the MIT licence:

```
MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```

## Avatar Studio

MIT License

Copyright (c) 2026 Rohit Biradar

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

<a href="https://jjrcn.github.io/PanoWorld-2.0/"><img width="100%" alt="PanoWorld 2.0 — Closing the Loop for Whole-House Reconstruction and Generation" src="https://raw.githubusercontent.com/jjrCN/PanoWorld-2.0/gh-pages/social.jpg"></a>

<h1 align="center">PanoWorld 2.0</h1>
<p align="center"><strong>Closing the Loop for Whole-House Reconstruction and Generation</strong></p>

<p align="center">
  <a href="https://scholar.google.com/citations?user=fLcVZKkAAAAJ&amp;hl=zh-CN">Jinrang Jia&thinsp;<sup>↗</sup></a> &nbsp;·&nbsp; <a href="https://traffic-x.github.io/">Yifeng Shi<sup>†</sup>&thinsp;<sup>↗</sup></a> &nbsp;·&nbsp; <a href="https://scholar.google.com/citations?user=fC_uBVsAAAAJ&amp;hl=zh-CN">Zhenjia Li&thinsp;<sup>↗</sup></a> &nbsp;·&nbsp; <a href="https://scholar.google.com/citations?hl=zh-CN&amp;user=uZA95JUAAAAJ">Mingwei Xing&thinsp;<sup>↗</sup></a> &nbsp;·&nbsp; <a href="https://scholar.google.com/citations?user=IX_j3OEAAAAJ&amp;hl=zh-CN">Xinliang Wang&thinsp;<sup>↗</sup></a><br>
  <strong>KE Holdings Inc.</strong><br>
  <sup>†</sup> Corresponding author
</p>

<p align="center">
  <a href="https://jjrcn.github.io/PanoWorld-2.0/"><strong>Project page ↗</strong></a> &nbsp; / &nbsp;
  <a href="https://arxiv.org/abs/2612.26339"><strong>arXiv ↗</strong></a> &nbsp; / &nbsp;
  <a href="https://huggingface.co/spaces/JiaJinrang/PanoWorld-2.0"><strong>Hugging Face Space ↗</strong></a> &nbsp; / &nbsp;
  <a href="#citation"><strong>BibTeX</strong></a><br>
  <a href="https://jjrcn.github.io/PanoWorld-2.0/#film">Watch the film</a> &nbsp; / &nbsp;
  <a href="https://jjrcn.github.io/PanoWorld-2.0/#asset">Rotate a 3D home</a> &nbsp; / &nbsp;
  <a href="https://jjrcn.github.io/PanoWorld-2.0/#tour">Explore 360° panoramas</a>
</p>

## One set of observations, many 3D homes

What would the same home look like with a different interior, a rearranged living room, or an entirely new floor plan? **PanoWorld 2.0** starts with sparse panoramas and their camera poses. It recovers a digital home, uses its geometry to guide new panoramic observations, and reconstructs each new sequence as a separate 3D asset.

<a href="https://jjrcn.github.io/PanoWorld-2.0/#asset"><img width="100%" alt="Three synchronized views of one generated home, from left to right — 3D Gaussian rendering, spatial structure and assembled white model" src="https://raw.githubusercontent.com/jjrCN/PanoWorld-2.0/gh-pages/asset.gif"></a>

<p align="center"><em>One generated home seen as a Gaussian scene, explicit structure, and an editable white model.</em></p>

## How the loop works

| Stage | What happens |
| --- | --- |
| **PanoWorld-Inverse** | Reconstruct a renderable 3D Gaussian scene alongside room regions, building elements and scene contents. Assemble the recovered structure into an untextured white model. |
| **PanoWorld-Edit** · optional | Keep the geometry for restyling, remove fine furnishings, reposition furniture, or reconfigure the layout. |
| **PanoWorld** | Generate a sequence of whole-house panoramas from geometric guides and a style reference. |
| **PanoWorld-Inverse** · again | Reconstruct the generated observations at their target poses. The new asset can guide another round. |

[Explore the method and results →](https://jjrcn.github.io/PanoWorld-2.0/#method)

## Availability

The [project page](https://jjrcn.github.io/PanoWorld-2.0/) hosts the film, interactive visualizations and selected figures. The paper is available on [arXiv:2612.26339](https://arxiv.org/abs/2612.26339). The main branch currently contains the project overview only. Code, model weights and datasets are not included.

## Citation

```bibtex
@misc{jia2026panoworld20closingloop,
  title={PanoWorld 2.0: Closing the Loop for Whole-House Reconstruction and Generation},
  author={Jinrang Jia and Yifeng Shi and Zhenjia Li and Mingwei Xing and Xinliang Wang},
  year={2026},
  eprint={2612.26339},
  archivePrefix={arXiv},
  primaryClass={cs.CV},
  url={https://arxiv.org/abs/2612.26339},
}
```

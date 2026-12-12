<div align="center">

由 **GPT-6.3 Astra** 制作

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/hero-dark.svg">
  <img src="assets/hero-light.svg" width="100%" alt="游园。提一盏灯，夜游苏州园林。图中是月下的拱桥、临水的亭子和倒映在池中的三盏灯。">
</picture>

<br>

[![License: MIT](https://img.shields.io/badge/license-MIT-788c5d?style=flat-square)](LICENSE)
![Three.js r187](https://img.shields.io/badge/Three.js-r187-788c5d?style=flat-square)
![WebGL 2](https://img.shields.io/badge/WebGL-2-788c5d?style=flat-square)
![WebGPU HDR](https://img.shields.io/badge/WebGPU-HDR-d97757?style=flat-square)

[English](README.md) · **简体中文**

</div>

_最后更新于 2026-12-12_

**游园** 是一座可以提灯夜游的苏州园林。穿过月洞门，沿九曲桥走到待月亭，或者贴着水面等锦鲤游过来。园里有十四处景，走近一处就点亮一处。最后一处亮起时，抬头看。

**[在线入园](https://justaboringname.github.io/youyuan/)** · [下载单文件版](https://github.com/Justaboringname/youyuan/releases/latest/download/youyuan.html) · [看 38 秒短片](https://justaboringname.github.io/youyuan/preview.html) · [完整演示](https://github.com/Justaboringname/youyuan/releases/latest)

[![从九曲桥望向待月亭，月亮和七层塔倒映在水里。](assets/garden.jpg)](https://justaboringname.github.io/youyuan/)

## 怎么玩

用支持 WebGL 2 的桌面浏览器打开，点击「入园」。下载版只有一个 HTML，双击就能离线玩。入园后才会出声。进度存在浏览器本地，换浏览器、移动文件或清除网站数据，都可能让游戏从头开始。

| 操作 | 按键 |
| --- | --- |
| 移动、疾行 | WASD、按住 Shift |
| 转向、远近 | 鼠标或方向键、滚轮 |
| 升空、下降 | 空格、C |
| 请流萤引路 | E |
| 展开园图 | 按住 Tab |
| 静音、暂停与设置 | M、Esc |

如果鼠标指针仍然可见，可以按住鼠标拖动转向。到池边后按住 C 降到水面，静候几秒，锦鲤就会跟着灯走。沿花木慢行，流萤也会跟上来。多去水边走几回，白鹭就不再躲你了。

<p align="center">
  <img width="49%" src="assets/guide.jpg" alt="流萤从月洞门前飞向下一处景">
  <img width="49%" src="assets/koi.jpg" alt="锦鲤向灯笼的倒影聚拢">
</p>

## 园子是怎么做的

- **造园。** [plan.js](src/plan.js) 记录岸线、道路和十四景的坐标。布景、园图和点灯判定都用这份数据。七层塔立在园外，站到塔影台上，池水就把塔借进了园里。
- **灯与倒影。** [lantern.js](src/lantern.js) 让园里的 114 盏灯按远近轮用五个点光源，手里的灯独占一个。镜像相机把对岸画进池里。[temporal.js](src/temporal.js) 用前面几帧的采样平滑屋檐和漏窗的边缘。
- **声音。** [audio.js](src/audio.js) 用 Web Audio 合成风声、虫鸣、水声和乐器。离岸越近，水声越清楚。经过戏台时，可以听听笛声。
- **画面。** 浏览器和显示器支持 HDR 时，[hdr.js](src/hdr.js) 通过 WebGPU 扩展亮度范围。其他情况下使用 WebGL 2 的 SDR 画面。按 Esc 可以调高光亮度和画面精度。游玩时有像素上限，4K 演示片单独逐帧渲染。

## 构建与测试

在 macOS 上用 Node 26 构建，用 Safari 试玩。构建会在仓库根目录生成 `index.html`。自动测试用静音的 WebKit 走完十四景，检查存档和恢复，截图保存在 `work/` 目录。

```sh
npm ci
npm run build
npx playwright install webkit
npm test
```

要指定机位，可以运行 `npm run shot -- --skip=1 --all=1 --pos=9,1.85,9 --cam=12,3.1,12 --look=-3,4,-10 --name=pond`。直接在网址后加 `?mute=1` 可以全程静音，加 `?hdr=0` 可以强制使用 SDR。

## 制作演示片

[film.js](tools/film.js) 在游戏场景中控制机位和题字，配乐离线混音。两版完整演示都是 86 秒、每秒 60 帧。短片从 SDR 版剪出。

```sh
npm run film:sdr
npm run film:hdr -- --sample
npm run film:hdr
```

SDR 版需要 Playwright WebKit 和带 libx264 的 FFmpeg。4K 版使用 macOS、Playwright WebKit、支持 HEVC VideoToolbox 的 FFmpeg 及 ffprobe。[PQ 着色器](tools/pq.js) 从线性浮点帧生成 10 位 BT.2020 画面。一次只运行一个录制任务。HDR 录制会检查内存，每秒保存一段到 `work/`，中断后重跑可复用完整片段。加 `--sample` 只制作前两秒。

修改头图后运行 `python3 assets/build/gen.py`，同时生成浅色与深色两个版本。

## 许可

[MIT](LICENSE)。单文件版内含 Three.js 的许可声明。

# 萤森造景 · 24 秒实机短片

本目录的源文件可用于更换镜头和字幕。所有镜头使用项目的场景生成器、角色和动作，使用脚本控制机位和输入。客栈镜头临时隐藏了近景的城墙和两盏路灯。未修改地图。视频使用中文画面字幕和原创器乐，不含旁白。

1. 项目根目录执行 `npm ci` 和 `node promo/score.mjs`。配乐与提示音均从波形合成。
2. 运行 `node promo/render.mjs`，需要系统可执行的 FFmpeg、WebGL 2 和中文字体。标题在制作机上使用思源宋体和 Noto Sans SC。本地服务仅监听回环地址。
3. 打开 [检查分镜](http://127.0.0.1:48577/sheet) 输出 sheet.jpg、cover.jpg。检查好后打开 [渲染正片](http://127.0.0.1:48577/film)，保持页面打开至写完 720 帧，生成 picture.mp4。请勿同时开启多次正片渲染。
4. 在项目根目录运行以下命令合并音画，另导出手机发布版本。

```sh
ffmpeg -i promo/picture.mp4 -i promo/score.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart promo/Grove-XHS.mp4
ffmpeg -i promo/Grove-XHS.mp4 -c:v libx264 -preset medium -crf 18 -maxrate 14M -bufsize 24M -g 60 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a copy -movflags +faststart promo/萤森造景-小红书竖屏.mp4
```

成片与封面可独立分发。以上命令重建时会询问是否覆盖同名成品。

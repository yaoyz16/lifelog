# 生活志 LifeLog

记录每一天的生活——工作、运动、饮食、睡眠、心情、体重与自由笔记。
手机与电脑打开同一网址即可使用，内容通过你自己的私有 GitHub 仓库自动同步，离线也能记录、联网后自动合并。按周 / 月 / 季 / 年统计汇总，配图表与年度热力图。

纯前端、零后端、零依赖：数据存于浏览器本地（IndexedDB）与你名下的私有仓库，无第三方服务器。

## 使用

1. 打开 GitHub Pages 线上网址（见下方 About 或仓库 Pages 设置），或在本地用任意静态服务器打开 `index.html`。
2. 手机浏览器可「添加到主屏幕」安装为 App。
3. 跨设备同步：在「设置 → GitHub 同步」填入数据仓库 `lifelog-data` 与一张仅授权该仓库 contents 读写的 fine-grained 令牌，每台设备各填一次即可。

## 同步令牌创建步骤

GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token
- Repository access: Only select repositories → 选 `lifelog-data`
- Permissions → Repository permissions → Contents: Read and write
- 生成后粘贴到 App 设置页

## 数据备份

设置页支持一键导出 / 导入 JSON，可随时留底或迁移。

# FORM · 体能日志

[打开 FORM](https://windsweeps.github.io/fitness-tracker/) · [iPhone 应用安装说明](ios/README.md)

## 在手机上使用

- **主屏幕版**。用 iPhone 的 Safari 打开 FORM，在分享菜单中选择「添加到主屏幕」。支持网页应用安装的浏览器也可以在「数据与备份」中选择「安装体能日志」。首次从主屏幕打开时保持联网，等「数据与备份」显示「动作库与记录可离线使用」后，即可断网重开。
- **iPhone 应用**。在 Mac 上用 Xcode 打开 [FORM 工程](ios/FORM.xcodeproj)，选定开发团队和目标 iPhone，按[安装说明](ios/README.md)完成签名和安装。应用支持 iOS 16 及以上版本，安装包内置记录、趋势和动作库。

## 查看动作和肌群

动作库包含 8 个分类、41 个内置动作，人体正面和背面模型共标注 23 个肌群。可以用动作、肌肉或器械名称搜索，也可以按分类或收藏筛选。搜索「硬拉」可分别查看传统硬拉、举重硬拉和罗马尼亚硬拉。输入「蝴蝶机夹胸」或 `Pec Fly` 可找到同一动作。

本版把举重硬拉按翻铃握距、抓举支撑按颈后宽握下潜接杠、大剪刀下拉按分动式器械下拉、吕小军飞鸟按过头侧平举收录。髋飞机归在「灵活性」，也可搜索 `Hip Airplane`。

带「动画」标记的 17 个动作可以在详情中循环播放。点击暂停或拖动进度条查看动作阶段，点击倍速按钮切换半速和原速。启用「减少动态效果」时手动播放。内置演示使用 WebGL 在本机绘制，支持离线查看。个人 GIF 和视频仍保存在各自动作的媒体栏。

吕小军飞鸟的侧举和过头轨迹参考[分解示范](https://ameblo.jp/takumi4290/entry-12883172794.html)与 [Catalyst Athletics 的动作说明](https://www.catalystathletics.com/exercise/865/Overhead-Lateral-Raise/)。动画采用通用人体模型，颜色沿用下方肌群图的分工。

打开动作，轻点肌群名称或模型上已标注的部位即可定位，再次轻点取消。力量与体能动作区分「主要发力」和「辅助与稳定」。拉伸动作标明牵伸目标，关节活动标明主要涉及的肌群。模型按常见做法概括分工，实际发力随动作变化，未测量个人的肌肉激活强度。

选择「添加动作」，填写名称、分类和器械。在「设置肌群」中选择动作类型和对应肌群，点击「查看肌肉模型」核对位置，最后点击「保存动作」。已有动作可在详情中「编辑」。

动作分类和分工参考 [StrengthLog 动作目录](https://www.strengthlog.com/exercise-directory/)、OpenStax 的[上肢肌肉](https://openstax.org/books/anatomy-and-physiology/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs)和[下肢肌肉](https://openstax.org/books/anatomy-and-physiology-2e/pages/11-6-appendicular-muscles-of-the-pelvic-girdle-and-lower-limbs)，以及 Cleveland Clinic 的[腹部肌肉功能](https://my.clevelandclinic.org/health/body/21755-abdominal-muscles)和[波比跳](https://health.clevelandclinic.org/how-to-do-burpee)。核心与灵活性动作参考 [HSS 核心训练与髋屈肌拉伸](https://www.hss.edu/health-library/move-better/core-strengthening-exercises)、[剑桥大学医院胸椎活动练习](https://www.cuh.nhs.uk/patient-information/thoracic-spine-exercises/)和 [NHS 踝背屈练习](https://www.opalreturntowork.nhs.uk/exercises/knee-to-wall-stretch/)。

动作变式参考 Catalyst Athletics 的[潘德雷划船](https://www.catalystathletics.com/exercise/867/Pendlay-Row/)、[举重硬拉](https://www.catalystathletics.com/exercise/176/Clean-Deadlift/)、[高翻](https://www.catalystathletics.com/exercise/67/Power-Clean/)、[高抓](https://www.catalystathletics.com/exercise/61/Power-Snatch/)、[抓举支撑](https://www.catalystathletics.com/exercise/80/Snatch-Balance/)、[过头蹲](https://www.catalystathletics.com/exercise/79/Overhead-Squat/)、[过头侧平举](https://www.catalystathletics.com/exercise/865/Overhead-Lateral-Raise/)和[单臂下压](https://www.catalystathletics.com/exercise/898/Single-Arm-Rope-Tricep-Pushdown/)。

器械和核心动作参考 Hammer Strength 的[分动式下拉](https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-iso-lateral-front-lat-pulldown)和[器械划船](https://www.lifefitness.com/en-us/catalog/strength-training/plate-loaded/plate-loaded-iso-lateral-row)、ACE 的[推胸和夹胸](https://www.acefitness.org/certifiednewsarticle/2884/ace-sponsored-research-top-3-most-effective-chest-exercises/)和[抗旋转训练](https://www.acefitness.org/resources/pros/expert-articles/5625/7-exercises-to-create-an-anti-rotation-progression-sequence/)。髋飞机的肌群标注参考[臀肌肌电研究摘要](https://pubmed.ncbi.nlm.nih.gov/40152281/)。

## 今日训练和日历

1. 在「今日」选择体感疲劳程度，或填写左右手握力。各项都可留空，空白和数值 `0` 分开保存。
2. 选择上肢推、上肢拉、下肢，可多选。添加动作时可切换到全部、收藏或自建动作。每个动作会列出此前最近一次记录的重量与组次，可沿用、增减、重排或临时换动作。每组可记录次数或秒数，重量填 0 表示自重。
3. 在「时长与消耗」核对训练类型和消耗。足球排在训练类型首位。iPhone 应用可以点击「从苹果健康导入训练」，允许读取后选择 Apple Watch 训练。时段重叠的记录只能选一条。导入会替换当天的类型、时长、活动能量和平均心率，不改变分化和动作。多次训练按运动时长加权计算平均心率。任一次缺少能量或心率，对应合计留空。网页可手动填写。
4. 填写营养素、餐食或全天摄入，点击「保存记录」。在「日历」按分化标记查看每日快照，选择日期可以补记或修改。下方保留最近 7 天、30 天和 90 天的趋势。

### 消耗与摄入的口径

训练消耗优先采用导入或填写的活动能量。缺失时用当天或此前最近一次体重估算，计算式为 `(MET − 1) × 体重 kg × 时长 h`，扣除同等时间的静息部分。全天总消耗单独记录。体感疲劳和握力用于回看训练状态，不参与热量换算。

估算参考 [2024 成人身体活动汇编](https://pacompendium.com/)中对应的活动。按[多动作力量训练 3.5、仅深蹲或硬拉 5、间歇训练 7、轻度拉伸 2.3](https://pacompendium.com/conditioning-exercise/)、[休闲足球 7](https://pacompendium.com/sports/)、[跑步 7.5](https://pacompendium.com/running/)、[骑行 7](https://pacompendium.com/bicycling/)、[休闲游泳 6](https://pacompendium.com/water-activities/) 和 [中速步行 3.8](https://pacompendium.com/walking/) 选择代表性 MET 值。

同一天多种训练均分所填时长。未填时长时只估算力量组次，按每次 3 秒或所填秒数、组间 90 秒推算。这些是应用假设，实际训练强度和休息时长会影响结果。缺少体重、时长与有效组次均缺失，或无法判断类型时不显示估算。

全天摄入依次采用手填总量、餐食合计、三项营养素折算值。折算参考 [FAO 通用 Atwater 系数](https://www.fao.org/4/y5022e/y5022e04.htm)，蛋白质和碳水化合物每克 4 kcal，脂肪每克 9 kcal。

## 迁移与备份

记录、动作和收藏保存在本机，使用 `localStorage` 的 `fitness-tracker:v1`。浏览器、主屏幕版和 iPhone 应用可能使用独立存储，数据不会自动同步。

旧版设备打开新版后自动补入本次新增动作，保留原来的编辑、收藏和删除。旧版备份可以在新版导入。新版备份包含动作库更新标记，请在新版应用中恢复。

1. 在原入口保存当前修改，打开「数据与备份」，选择「导出备份」。在 iPhone 应用的系统分享面板中选择「存储到『文件』」。
2. 在新入口打开「数据与备份」，选择「导入备份」并选取 JSON 文件。已有内容会合并，同一天的记录或同一动作存在差异时会先提示确认替换。
3. 核对历史记录、收藏、自建动作和肌群标注。备份只保留媒体地址，演示文件需另行保存。

## 放入自己的 GIF / 视频

在动作详情中选择「编辑」，展开「GIF 与视频」，填写指向图片或视频文件的 HTTPS 直链并保存。外部演示需要联网，视频建议使用 MP4（H.264）。

如需随应用提供素材，将文件放入 `assets/media/`，在动作中填写相对路径，例如 `assets/media/squat.gif`。网页需要重新发布，iPhone 应用需要重新构建安装。网页离线缓存默认不含这些演示文件。

GitHub Pages 和此仓库中的素材公开可见。请将个人备份和私人视频保留在仓库之外。

## 本地运行

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

在仓库根目录启动服务后，打开 `http://127.0.0.1:8765/`。

## GitHub Pages

网页由 HTML、CSS 和 JavaScript 组成，无需构建。在仓库 Settings → Pages 中选择 **Deploy from a branch**，分支 `codex/publish`，目录 `/ (root)`。入口为 `index.html`，`.nojekyll` 用于直接提供静态资源。应用资源采用相对路径，适配仓库子路径。

每次更新已缓存的网页文件时，递增 [sw.js](sw.js) 中 `version` 的版本后缀。增删离线资源时同步调整 `resources`。新资源下载完成后，保存草稿并关闭所有旧页面与主屏幕版，再次打开即可使用新版。缓存版本与个人数据的存储键相互独立。

## 验证

```sh
node --test tests/data.test.cjs
```

浏览器检查需要 Playwright 和 Chrome。在本地服务保持运行时，另开终端进入仓库根目录，指定实际入口并执行下列命令。

```sh
export FORM_TEST_URL=http://127.0.0.1:8765/
node tests/mobile.cjs
node tests/transfer.cjs
node tests/training.cjs
```

设置 `CHROME_EXECUTABLE` 可指定 Chrome 路径。网页检查在 `.work/` 下创建独立浏览器环境。`mobile.cjs` 检查触屏交互、布局、肌群定位和断网重开。`transfer.cjs` 检查自建动作、肌群编辑和备份恢复。`training.cjs` 检查跨日组次、训练分化、日历、摄入估算和备份迁移。健康读取需要在已授权的 iPhone 上验证。

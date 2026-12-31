# FORM · 体能日志（iPhone）

在 Mac 上打开 [FORM.xcodeproj](FORM.xcodeproj)，选择 `FORM` 和目标 iPhone。在项目的 **Signing & Capabilities** 中选择支持 HealthKit 的开发团队，确认签名包含 `com.apple.developer.healthkit`，点击 **Run** 完成签名和安装。应用要求 iOS 16 或更高版本，工程使用 Swift 6。

应用随安装包提供今日训练、训练日历、趋势、动作库和正背面肌肉模型。修改仓库根目录的网页或 `assets/media/` 后，重新构建应用即可带入更新。外部演示请使用 HTTPS 媒体直链，播放时需要联网。

## 读取 Apple Watch 训练

在 iPhone 版选定日期，点击「从苹果健康导入训练」。首次使用时，在系统面板允许读取体能训练、活动能量和心率。核对时间和来源，选择「导入所选训练」，保存当天记录。重叠时段只能选择一项，避免重复计算。

导入会替换所选日期的训练类型、时长、活动能量和平均心率，保留已填的动作和组次。多项训练按时长加权计算平均心率。若任何一项缺少活动能量或心率，相应的合计或平均值留空。

应用只在主动导入时读取「健康」，不向「健康」写入数据。训练按 iPhone 本地开始日期归档，时长采用训练自身记录的运动时间。活动能量和平均心率来自[单次训练统计](https://developer.apple.com/documentation/healthkit/hkworkout/statistics(for:))，未记录的数值留空。若列表为空，请检查日期、手表同步状态和「健康」中的[读取权限及可访问时段](https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data)。

GitHub Pages 和从 Safari 添加到主屏幕的网页无法调用这个原生入口。导出的 JSON 包含日志中已保存的训练数值，请妥善保管。

网页版和 iPhone 应用各自保存数据。迁移时，先在原入口的「数据与备份」导出 JSON，再在新入口的同一位置导入。iPhone 导出使用系统分享面板，选择「存储到『文件』」即可保留备份。备份记录媒体地址，媒体文件需要另行保留。

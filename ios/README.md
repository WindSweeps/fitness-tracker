# FORM · 体能日志（iPhone）

在 Mac 上打开 [FORM.xcodeproj](FORM.xcodeproj)，选择 `FORM` 和目标 iPhone。在项目的 **Signing & Capabilities** 中选择开发团队，点击 **Run** 完成签名和安装。应用要求 iOS 16 或更高版本，工程使用 Swift 6。

应用随安装包提供每日记录、趋势、动作库和正背面肌肉模型。修改仓库根目录的网页或 `assets/media/` 后，重新构建应用即可带入更新。外部演示请使用 HTTPS 媒体直链，播放时需要联网。

网页版和 iPhone 应用各自保存数据。迁移时，先在原入口的「数据与备份」导出 JSON，再在新入口的同一位置导入。iPhone 导出使用系统分享面板，选择「存储到『文件』」即可保留备份。备份记录媒体地址，媒体文件需要另行保留。

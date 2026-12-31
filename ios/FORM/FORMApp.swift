import SwiftUI
import WebKit

@main
struct FORMApp: App {
    var body: some Scene {
        WindowGroup {
            JournalView()
                .background(Color(red: 239 / 255, green: 242 / 255, blue: 237 / 255).ignoresSafeArea())
                .preferredColorScheme(.light)
        }
    }
}

private struct JournalView: UIViewControllerRepresentable {
    func makeCoordinator() -> JournalCoordinator {
        JournalCoordinator()
    }

    func makeUIViewController(context: Context) -> UIViewController {
        let controller = UIViewController()
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.userContentController.addScriptMessageHandler(
            context.coordinator, contentWorld: .page, name: "exportBackup"
        )
        configuration.userContentController.addScriptMessageHandler(
            context.coordinator, contentWorld: .page, name: "formHealth"
        )

        let browser = WKWebView(frame: .zero, configuration: configuration)
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        browser.scrollView.keyboardDismissMode = .interactive
        browser.navigationDelegate = context.coordinator
        browser.isOpaque = false
        controller.view = browser
        context.coordinator.host = controller
        context.coordinator.openJournal(in: browser)
        return controller
    }

    func updateUIViewController(_ controller: UIViewController, context: Context) {}
}

@MainActor
private final class JournalCoordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    weak var host: UIViewController?
    private let entry = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web")!
    private let health = HealthWorkouts()
    private var readingHealth = false

    func openJournal(in browser: WKWebView) {
        browser.loadFileURL(entry, allowingReadAccessTo: entry.deletingLastPathComponent())
    }

    private func isJournal(_ url: URL?) -> Bool {
        guard let url, url.isFileURL else { return false }
        return url.standardizedFileURL.path == entry.standardizedFileURL.path
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        // 外部资料交给系统浏览器，应用内只加载随包提供的入口。
        if action.targetFrame?.isMainFrame == true, isJournal(action.request.url) {
            return .allow
        }
        if action.navigationType == .linkActivated, action.sourceFrame.isMainFrame,
           let url = action.request.url, url.scheme == "https" {
            await UIApplication.shared.open(url)
        }
        return .cancel
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        openJournal(in: webView)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        reportLoadError(error, in: webView)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        reportLoadError(error, in: webView)
    }

    private func reportLoadError(_ error: Error, in browser: WKWebView) {
        guard (error as? URLError)?.code != .cancelled else { return }
        let alert = UIAlertController(
            title: "体能日志无法打开", message: error.localizedDescription, preferredStyle: .alert
        )
        alert.addAction(UIAlertAction(title: "重新打开", style: .default) { [weak self] _ in
            self?.openJournal(in: browser)
        })
        host?.present(alert, animated: true)
    }

    func userContentController(
        _ controller: WKUserContentController,
        didReceive message: WKScriptMessage,
        replyHandler: @escaping @MainActor (Any?, String?) -> Void
    ) {
        guard message.frameInfo.isMainFrame,
              isJournal(message.frameInfo.request.url), isJournal(message.webView?.url),
              let host, host.view === message.webView, host.view.window != nil,
              host.presentedViewController == nil else {
            replyHandler(nil, "请回到体能日志后重试。")
            return
        }
        if message.name == "formHealth" {
            guard let payload = message.body as? [String: String],
                  let date = payload["date"], date.utf8.count == 10 else {
                replyHandler(nil, "请选择有效的训练日期。")
                return
            }
            guard !readingHealth else {
                replyHandler(nil, "正在读取训练，请稍候。")
                return
            }
            readingHealth = true
            Task {
                defer { readingHealth = false }
                do {
                    let sessions = try await health.read(date: date)
                    guard isJournal(message.webView?.url), host.view === message.webView,
                          host.view.window != nil else {
                        replyHandler(nil, "请回到体能日志后重试。")
                        return
                    }
                    replyHandler(sessions, nil)
                } catch {
                    replyHandler(nil, "读取训练失败。\(error.localizedDescription)")
                }
            }
            return
        }
        guard message.name == "exportBackup", let payload = message.body as? [String: String],
              let content = payload["content"], content.utf8.count <= 10 * 1024 * 1024,
              let name = payload["name"], name.utf8.count <= 80,
              name.hasPrefix("form-"), name.hasSuffix(".json"),
              name.rangeOfCharacter(from: CharacterSet.alphanumerics.union(CharacterSet(charactersIn: ".-")).inverted) == nil else {
            replyHandler(nil, "请检查备份文件名和内容，文件最大为 10 MB。")
            return
        }

        let folder = URL.cachesDirectory.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        let file = folder.appending(path: name, directoryHint: .notDirectory)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try Data(content.utf8).write(to: file, options: [.atomic, .completeFileProtection])
        } catch {
            replyHandler(nil, error.localizedDescription)
            return
        }

        let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = host.view
        share.popoverPresentationController?.sourceRect = host.view.bounds
        share.completionWithItemsHandler = { _, completed, _, error in
            do {
                try FileManager.default.removeItem(at: folder)
            } catch {
                replyHandler(nil, "无法清除分享缓存。\(error.localizedDescription)")
                return
            }
            replyHandler(completed, error?.localizedDescription)
        }
        host.present(share, animated: true)
    }
}

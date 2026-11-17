import WebKit

final class StartScript {
    private var script: WKUserScript?

    func install(_ report: [String: Any]?, into controller: WKUserContentController) {
        let others = controller.userScripts.filter { $0 !== script }
        controller.removeAllUserScripts()
        others.forEach { controller.addUserScript($0) }
        script = nil

        guard let report = report, let source = LayoutReport.startScriptSource(for: report) else { return }

        let installed = WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        controller.addUserScript(installed)
        script = installed
    }
}

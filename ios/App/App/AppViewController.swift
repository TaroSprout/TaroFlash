import UIKit
import Capacitor

final class SplashView: UIView {
    static let logoSize: CGFloat = 96

    override init(frame: CGRect) {
        super.init(frame: frame)

        backgroundColor = UIColor(named: "SplashBackground")
        autoresizingMask = [.flexibleWidth, .flexibleHeight]

        let logo = UIImageView(image: UIImage(named: "SplashLogo"))
        logo.contentMode = .scaleAspectFit
        logo.translatesAutoresizingMaskIntoConstraints = false
        addSubview(logo)

        NSLayoutConstraint.activate([
            logo.centerXAnchor.constraint(equalTo: centerXAnchor),
            logo.centerYAnchor.constraint(equalTo: centerYAnchor),
            logo.widthAnchor.constraint(equalToConstant: SplashView.logoSize),
            logo.heightAnchor.constraint(equalToConstant: SplashView.logoSize)
        ])
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }
}

class AppViewController: CAPBridgeViewController {
    private let layoutContextPlugin = LayoutContextPlugin()
    private var hasLoadedWebView = false
    private var splashView: SplashView?

    override func capacitorDidLoad() {
        // Register the app's own Swift plugins here with bridge?.registerPluginInstance(_:)
        bridge?.registerPluginInstance(RefreshPlugin())
        bridge?.registerPluginInstance(FileSharePlugin())
        bridge?.registerPluginInstance(AudioSessionPlugin())
        bridge?.registerPluginInstance(WebAuthSessionPlugin())
        bridge?.registerPluginInstance(layoutContextPlugin)
        layoutContextPlugin.attach(to: view)
        layoutContextPlugin.onPaintProgress = { [weak self] in self?.hideSplashOncePainted() }
    }

    override func viewDidLoad() {}

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        layoutContextPlugin.layoutDidChange(animationDuration: UIView.inheritedAnimationDuration)
        loadWebViewOnFirstLayout()
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        layoutContextPlugin.willTransition(with: coordinator)
    }

    private func loadWebViewOnFirstLayout() {
        guard !hasLoadedWebView, view.window != nil, view.bounds.width > 0 else { return }

        hasLoadedWebView = true

        if !layoutContextPlugin.hasSavedSnapshot { showSplash() }

        layoutContextPlugin.adoptLaunchSnapshot()
        loadWebView()
    }

    private func showSplash() {
        let splash = SplashView(frame: view.bounds)
        view.addSubview(splash)
        splashView = splash
    }

    private func hideSplashOncePainted() {
        guard layoutContextPlugin.paintGate.hasPaintedActiveLayout else { return }

        splashView?.removeFromSuperview()
        splashView = nil
    }
}

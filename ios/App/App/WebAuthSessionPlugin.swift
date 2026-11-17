import AuthenticationServices
import Capacitor
import UIKit

@objc(WebAuthSessionPlugin)
public class WebAuthSessionPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding {
    public let identifier = "WebAuthSessionPlugin"
    public let jsName = "WebAuthSession"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise)
    ]

    private var session: ASWebAuthenticationSession?

    @objc func authenticate(_ call: CAPPluginCall) {
        guard let urlString = call.getString("url"), let url = URL(string: urlString) else {
            call.reject("Missing or invalid url")
            return
        }
        guard let callbackScheme = call.getString("callbackScheme") else {
            call.reject("Missing callbackScheme")
            return
        }
        guard !callbackScheme.isEmpty else {
            call.reject("Missing callbackScheme")
            return
        }

        DispatchQueue.main.async {
            // A second call (a double tap on the sign-in button) would replace and release the
            // in-flight session, leaving the first call's promise unsettled.
            guard self.session == nil else {
                call.reject("An authentication session is already in progress")
                return
            }

            let session = ASWebAuthenticationSession(
                url: url,
                callbackURLScheme: callbackScheme
            ) { [weak self] callbackURL, error in
                self?.session = nil

                if let error = error {
                    if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin {
                        call.resolve(["url": NSNull()])
                    } else {
                        call.reject(error.localizedDescription, nil, error)
                    }
                    return
                }

                guard let callbackURL = callbackURL else {
                    call.reject("No callback URL returned")
                    return
                }

                call.resolve(["url": callbackURL.absoluteString])
            }

            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = false
            self.session = session

            if !session.start() {
                self.session = nil
                call.reject("Could not start the authentication session")
            }
        }
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        return bridge?.webView?.window ?? ASPresentationAnchor()
    }
}

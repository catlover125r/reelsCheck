import UIKit
import UniformTypeIdentifiers

class ShareViewController: UIViewController {

    private let apiURL = "https://reelchecker-production.up.railway.app/api/check"
    private let appScheme = "reelcheck"

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(white: 0, alpha: 0.5)
        showSpinner(message: "Sending to ReelCheck…")
        extractURL()
    }

    private func extractURL() {
        guard let items = extensionContext?.inputItems as? [NSExtensionItem] else {
            finish(error: "No items"); return
        }

        var allProviders: [NSItemProvider] = []
        for item in items {
            allProviders += item.attachments ?? []
        }

        // Try every possible type that might contain a URL
        let typesToTry = [
            UTType.url.identifier,
            UTType.plainText.identifier,
            "public.url",
            "public.plain-text",
            "com.apple.share-services",
        ]

        func tryNext(_ providers: [NSItemProvider], _ types: [String]) {
            guard !providers.isEmpty else { finish(error: "No URL found"); return }
            let provider = providers[0]
            let rest = Array(providers.dropFirst())

            for type_ in types {
                if provider.hasItemConformingToTypeIdentifier(type_) {
                    provider.loadItem(forTypeIdentifier: type_, options: nil) { [weak self] item, _ in
                        DispatchQueue.main.async {
                            guard let self = self else { return }
                            if let url = item as? URL, url.absoluteString.contains("instagram.com") {
                                self.submit(url: url.absoluteString)
                            } else if let str = item as? String {
                                if let found = self.extractInstagramURL(from: str) {
                                    self.submit(url: found)
                                } else {
                                    tryNext(rest, types)
                                }
                            } else {
                                tryNext(rest, types)
                            }
                        }
                    }
                    return
                }
            }
            tryNext(rest, types)
        }

        tryNext(allProviders, typesToTry)
    }

    private func extractInstagramURL(from text: String) -> String? {
        let patterns = [
            "https://www.instagram.com/reel/",
            "https://instagram.com/reel/",
            "https://www.instagram.com/p/",
        ]
        for pattern in patterns {
            if let range = text.range(of: pattern) {
                let urlStart = String(text[range.lowerBound...])
                let url = urlStart.components(separatedBy: CharacterSet.whitespacesAndNewlines).first ?? ""
                return url.isEmpty ? nil : url
            }
        }
        return nil
    }

    private func submit(url: String) {
        guard let endpoint = URL(string: apiURL) else { finish(error: "Bad API URL"); return }

        var req = URLRequest(url: endpoint)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONEncoder().encode(["url": url])
        req.timeoutInterval = 60

        URLSession.shared.dataTask(with: req) { [weak self] data, _, error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                if let error = error { self.finish(error: error.localizedDescription); return }
                guard let data = data,
                      let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                      let id = json["id"] as? String else {
                    self.finish(error: "Bad response"); return
                }
                self.openApp(id: id)
            }
        }.resume()
    }

    private func openApp(id: String) {
        guard let url = URL(string: "\(appScheme)://reel/\(id)") else {
            extensionContext?.completeRequest(returningItems: [], completionHandler: nil); return
        }
        extensionContext?.open(url) { [weak self] _ in
            self?.extensionContext?.completeRequest(returningItems: [], completionHandler: nil)
        }
    }

    private func finish(error: String? = nil) {
        if let errorMsg = error {
            print("[ReelCheck] Error: \(errorMsg)")
            let alert = UIAlertController(title: "ReelCheck Failed", message: errorMsg, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default) { [weak self] _ in
                self?.extensionContext?.completeRequest(returningItems: [], completionHandler: nil)
            })
            present(alert, animated: true)
        } else {
            extensionContext?.completeRequest(returningItems: [], completionHandler: nil)
        }
    }

    private func showSpinner(message: String) {
        let container = UIView()
        container.backgroundColor = UIColor(red: 15/255, green: 23/255, blue: 42/255, alpha: 1)
        container.layer.cornerRadius = 16
        container.translatesAutoresizingMaskIntoConstraints = false

        let spinner = UIActivityIndicatorView(style: .medium)
        spinner.color = .white
        spinner.startAnimating()
        spinner.translatesAutoresizingMaskIntoConstraints = false

        let label = UILabel()
        label.text = message
        label.textColor = UIColor(white: 0.8, alpha: 1)
        label.font = .systemFont(ofSize: 15)
        label.translatesAutoresizingMaskIntoConstraints = false

        let stack = UIStackView(arrangedSubviews: [spinner, label])
        stack.axis = .horizontal
        stack.spacing = 12
        stack.alignment = .center
        stack.translatesAutoresizingMaskIntoConstraints = false

        container.addSubview(stack)
        view.addSubview(container)

        NSLayoutConstraint.activate([
            stack.centerXAnchor.constraint(equalTo: container.centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: container.centerYAnchor),
            stack.leadingAnchor.constraint(greaterThanOrEqualTo: container.leadingAnchor, constant: 20),
            container.widthAnchor.constraint(greaterThanOrEqualToConstant: 220),
            container.heightAnchor.constraint(equalToConstant: 64),
            container.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            container.centerYAnchor.constraint(equalTo: view.centerYAnchor),
        ])
    }
}

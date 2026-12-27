import UIKit
import WebKit
import WidgetKit

final class SitoController: UIViewController {
    private static let casa = Sito.casa
    private var daAprire: URL?
    private var ultimo: URL?
    private var riprova: Timer?
    private var web: WKWebView!
    private let avviso = UIStackView()
    private var scaricati: [ObjectIdentifier: URL] = [:]

    override func viewDidLoad() {
        super.viewDidLoad()
        let fondo = UIColor(named: "Fondo")
        view.backgroundColor = fondo

        let conf = WKWebViewConfiguration()
        conf.limitsNavigationsToAppBoundDomains = true // senza questo iOS non attiva la copia offline
        conf.applicationNameForUserAgent = "MyLifeApp"
        conf.allowsInlineMediaPlayback = true
        conf.userContentController.addScriptMessageHandler(Messaggi(), contentWorld: .page, name: "mylife")
        conf.userContentController.add(MessaggiAllenamento(), contentWorld: .page, name: "mylifeAllenamento")
        web = WKWebView(frame: .zero, configuration: conf)
        web.isOpaque = false
        web.backgroundColor = fondo
        web.scrollView.backgroundColor = fondo
        web.scrollView.contentInsetAdjustmentBehavior = .never // ai margini pensa già il sito
        web.allowsBackForwardNavigationGestures = true
        web.navigationDelegate = self
        web.uiDelegate = self
        #if DEBUG
        web.isInspectable = true
        #endif
        riempi(web)
        preparaAvviso()
        Avvisi.unico.cambiato = { [weak web] in web?.evaluateJavaScript("typeof DB!=='undefined'&&DB.pull().then(()=>render(true));0") }
        apri()
    }

    private func apri() {
        riprova?.invalidate()
        ultimo = daAprire ?? web.url ?? ultimo ?? Self.casa
        daAprire = nil
        web.load(URLRequest(url: ultimo ?? Self.casa))
    }

    /// mylife://apri/briefing/ oppure mylife://apri/!/studio, che sta per /#/studio
    func apri(collegamento u: URL) {
        guard u.scheme == "mylife", u.host == "apri" else { return }
        let percorso = u.path(percentEncoded: true).replacingOccurrences(of: "/!", with: "/#")
        guard let meta = URL(string: percorso, relativeTo: Self.casa)?.absoluteURL, delSito(meta) else { return }
        daAprire = meta
        if isViewLoaded { apri() } // altrimenti ci pensa viewDidLoad
    }

    func aggiornaWidget() {
        let compito = UIApplication.shared.beginBackgroundTask()
        Task { @MainActor in
            await ricordaAccesso()
            try? await Task.sleep(nanoseconds: 2_000_000_000) // il tempo di salvare sul sito le ultime spunte
            WidgetCenter.shared.reloadAllTimelines()
            await Avvisi.unico.aggiorna() // le cose appena spuntate non vanno più ricordate
            Avvisi.prenota()
            UIApplication.shared.endBackgroundTask(compito)
        }
    }

    /// passa ai widget l'accesso fatto nel sito, e lo toglie quando esci da MyLife
    @MainActor private func ricordaAccesso() async {
        guard web != nil else { return }
        let c = await web.configuration.websiteDataStore.httpCookieStore.allCookies().first { $0.name == "mylife" && $0.domain == Self.casa.host }
        guard c?.value != Accesso.leggi() else { return }
        let esito = Accesso.salva(c?.value)
        if esito != errSecSuccess { print("portachiavi: \(esito)") }
        WidgetCenter.shared.reloadAllTimelines()
    }

    private func riempi(_ v: UIView) {
        v.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(v)
        NSLayoutConstraint.activate([
            v.topAnchor.constraint(equalTo: view.topAnchor), v.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            v.leadingAnchor.constraint(equalTo: view.leadingAnchor), v.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])
    }

    // si vede solo se manca la rete e non c'è ancora una copia salvata
    private func preparaAvviso() {
        let testo = UILabel()
        testo.text = "Non riesco ad aprire MyLife.\nControlla la connessione."
        testo.numberOfLines = 0
        testo.textAlignment = .center
        testo.textColor = .secondaryLabel
        testo.font = .preferredFont(forTextStyle: .body)
        var c = UIButton.Configuration.filled()
        c.title = "Riprova"
        c.baseBackgroundColor = UIColor(red: 0.95, green: 0.71, blue: 0.18, alpha: 1)
        c.baseForegroundColor = .black
        c.cornerStyle = .capsule
        let riprova = UIButton(configuration: c, primaryAction: UIAction { [weak self] _ in self?.apri() })
        avviso.axis = .vertical
        avviso.alignment = .center
        avviso.spacing = 20
        avviso.addArrangedSubview(testo)
        avviso.addArrangedSubview(riprova)
        avviso.isHidden = true
        avviso.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(avviso)
        NSLayoutConstraint.activate([
            avviso.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            avviso.centerYAnchor.constraint(equalTo: view.centerYAnchor),
        ])
    }

    private func delSito(_ u: URL) -> Bool { u.host == Self.casa.host && u.port == Self.casa.port }

    private func fuori(_ u: URL) {
        if ["http", "https", "mailto", "tel"].contains(u.scheme?.lowercased() ?? "") { UIApplication.shared.open(u) }
    }

    private func fallita(_ errore: Error) {
        let e = errore as NSError
        if e.code == NSURLErrorCancelled || e.domain == "WebKitErrorDomain" { return } // navigazione sostituita da un'altra
        print("apertura non riuscita: \(e.domain) \(e.code) \(e.localizedDescription)")
        avviso.isHidden = false
        // riprova da solo finché non torna la rete; il pulsante serve solo ad anticipare
        riprova?.invalidate()
        riprova = Timer.scheduledTimer(withTimeInterval: 4, repeats: false) { [weak self] _ in self?.apri() }
    }
}

/// quello che il sito può chiedere all'app (nativoApp in public/index.html): blocco, notifiche, Salute, timer di studio, «Chiedi»
private final class Messaggi: NSObject, WKScriptMessageHandlerWithReply {
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        let origine = m.frameInfo.securityOrigin
        guard m.frameInfo.isMainFrame, origine.host == Sito.casa.host,
              let corpo = m.body as? [String: Any], let tipo = corpo["tipo"] as? String else { return replyHandler(nil, "richiesta non valida") }
        func testo(_ k: String, _ n: Int = 80) -> String { String((corpo[k] as? String ?? "").prefix(n)) }
        func data(_ k: String) -> Date? { (corpo[k] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) } }
        Task { @MainActor in
            switch tipo {
            case "blocco":
                if let voluto = corpo["attivo"] as? Bool { await Blocco.unico.imposta(voluto) }
                replyHandler(["attivo": Blocco.unico.attivo, "nome": Blocco.unico.nome], nil)
            case "avvisi": replyHandler(await Avvisi.unico.richiesta(corpo), nil)
            case "salute": replyHandler(["giorni": await Salute.storia(giorni: min(400, max(1, (corpo["giorni"] as? NSNumber)?.intValue ?? 14)))], nil)
            case "studio":
                if let fine = data("fine") { TimerStudio.unico.parte(nome: testo("nome"), pausa: testo("fase") == "pausa", da: data("inizio") ?? .now, a: fine) } else { TimerStudio.unico.ferma() }
                replyHandler(nil, nil)
            case "chiedi": replyHandler(await Chiedi.interpreta(testo("testo", 300), obiettivi: (corpo["obiettivi"] as? [String] ?? []).map { String($0.prefix(60)) }), nil)
            default: replyHandler(nil, "richiesta non valida")
            }
        }
    }
}

/// l'allenamento in corso (nativo() in public/allenamento.js): recupero e cronometro sulla schermata di blocco
private final class MessaggiAllenamento: NSObject, WKScriptMessageHandler {
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        let origine = m.frameInfo.securityOrigin
        guard m.frameInfo.isMainFrame, origine.host == Sito.casa.host, let corpo = m.body as? [String: Any], let tipo = corpo["tipo"] as? String else { return }
        func data(_ k: String) -> Date? { (corpo[k] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) } }
        func testo(_ k: String) -> String { String((corpo[k] as? String ?? "").prefix(80)) }
        switch tipo {
        case "allenamento-inizio": Recupero.unico.inizia(data("inizio") ?? .now, titolo: testo("titolo"))
        case "recupero": if let fine = data("fine") { Recupero.unico.parte(da: data("inizio"), a: fine, esercizio: testo("esercizio"), prossimo: testo("prossimo")) }
        case "recupero-stop": Recupero.unico.ferma()
        case "allenamento-fine": Recupero.unico.termina()
        case "salute-richiesta":
            let giorno = testo("data"), web = m.webView
            Task { @MainActor in
                // senza dati o senza permesso la risposta è vuota: il check-in resta manuale
                let d = await Salute.leggi(giorno) ?? ["data": giorno]
                _ = try? await web?.callAsyncJavaScript("window.gxSalute && window.gxSalute(d)", arguments: ["d": d], in: nil, contentWorld: .page)
            }
        default: break
        }
    }
}

extension SitoController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor azione: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = azione.request.url else { return decisionHandler(.cancel) }
        if azione.shouldPerformDownload { return decisionHandler(.download) }
        // i link verso altri siti si aprono in Safari
        if azione.targetFrame?.isMainFrame ?? true, ["http", "https", "mailto", "tel"].contains(u.scheme ?? ""), !delSito(u) {
            fuori(u)
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { Task { await ricordaAccesso() } }
    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) { avviso.isHidden = true }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { fallita(error) }

    // iOS può chiudere la pagina in secondo piano per liberare memoria: la riapro
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { apri() }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
}

// "Esporta" nelle Impostazioni di MyLife: il file si salva o si condivide dal foglio di iOS
extension SitoController: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let cartella = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try? FileManager.default.createDirectory(at: cartella, withIntermediateDirectories: true)
        let file = cartella.appendingPathComponent(suggestedFilename)
        scaricati[ObjectIdentifier(download)] = file
        completionHandler(file)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = scaricati.removeValue(forKey: ObjectIdentifier(download)) else { return }
        let foglio = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        foglio.popoverPresentationController?.sourceView = view
        present(foglio, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        scaricati[ObjectIdentifier(download)] = nil
    }
}

// finestre di conferma del sito (per esempio "Salto allenamento oggi?") e link in una nuova scheda
extension SitoController: WKUIDelegate {
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for azione: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = azione.request.url { if delSito(u) { webView.load(azione.request) } else { fuori(u) } }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        chiedi(message, annulla: false) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        chiedi(message, annulla: true, completionHandler)
    }

    private func chiedi(_ testo: String, annulla: Bool, _ fine: @escaping (Bool) -> Void) {
        guard presentedViewController == nil, view.window != nil else { return fine(false) }
        let a = UIAlertController(title: nil, message: testo, preferredStyle: .alert)
        if annulla { a.addAction(UIAlertAction(title: "Annulla", style: .cancel) { _ in fine(false) }) }
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in fine(true) })
        present(a, animated: true)
    }
}

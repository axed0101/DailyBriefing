import AppIntents
import Foundation

/// Le spunte date fuori dall'app, dai tasti delle notifiche e dai widget: POST /api/spunta (src/avvisi.js).
/// Senza rete restano in coda, nell'ordine in cui le hai date. App e widget hanno ciascuno la sua coda.
actor Spunte {
    static let unico = Spunte()
    struct Azione: Codable { var id, azione: String } // id = '<AAAA-MM-GG>.<obiettivo>'
    private let ricordi = UserDefaults.standard
    private(set) var coda: [Azione] {
        get { ricordi.data(forKey: "spunte").flatMap { try? JSONDecoder().decode([Azione].self, from: $0) } ?? [] }
        set { ricordi.set(try? JSONEncoder().encode(newValue), forKey: "spunte") }
    }
    private var inInvio = false

    func aggiungi(_ id: String, _ azione: String) {
        coda.removeAll { $0.id == id } // conta l'ultima scelta
        coda.append(Azione(id: id, azione: azione))
    }

    func invia() async {
        guard !inInvio else { return }
        inInvio = true
        defer { inInvio = false }
        while let a = coda.first {
            guard let corpo = try? JSONEncoder().encode(a), let (stato, _) = try? await Sito.chiama("api/spunta", corpo: corpo), stato == 200 || stato == 400 || stato == 404 else { return }
            // mentre partiva può essere arrivata una scelta nuova sullo stesso obiettivo: quella resta
            if let i = coda.firstIndex(where: { $0.id == a.id && $0.azione == a.azione }) { coda.remove(at: i) }
        }
    }

    /// il riepilogo con le spunte non ancora arrivate al sito
    func applica(_ r: Riepilogo) -> Riepilogo {
        var r = r
        for a in coda {
            guard let i = r.voci.firstIndex(where: { "\(r.data).\($0.id)" == a.id }) else { continue }
            let prima = r.voci[i].come == .fatto
            r.voci[i].stato = a.azione == "fatta" ? "fatto" : a.azione == "salta" ? "saltato" : "da fare"
            let dopo = r.voci[i].come == .fatto
            if prima != dopo {
                r.fatti += dopo ? 1 : -1
                r.pct = r.totale > 0 ? min(100, max(0, r.pct + (dopo ? 100 : -100) / r.totale)) : r.pct
            }
        }
        return r
    }
}

extension Sito {
    /// una richiesta al sito con l'accesso di MyLife: GET, oppure POST se c'è un corpo
    static func chiama(_ percorso: String, corpo: Data? = nil) async throws -> (Int, Data) {
        guard let gettone = Accesso.leggi(), let u = URL(string: percorso, relativeTo: casa) else { throw Riepilogo.Problema.accesso }
        var r = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
        r.httpShouldHandleCookies = false
        r.setValue("mylife=\(gettone)", forHTTPHeaderField: "Cookie")
        if let corpo {
            r.httpMethod = "POST"
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            r.httpBody = corpo
        }
        let (d, risposta) = try await URLSession.shared.data(for: r)
        let stato = (risposta as? HTTPURLResponse)?.statusCode ?? 0
        if stato == 401 { throw Riepilogo.Problema.accesso }
        return (stato, d)
    }
}

/// il cerchio nei widget: segna come fatto, o toglie la spunta, senza aprire l'app
struct SpuntaObiettivo: AppIntent {
    static var title: LocalizedStringResource = "Spunta obiettivo"
    static var isDiscoverable: Bool { false }
    @Parameter(title: "Obiettivo") var id: String
    @Parameter(title: "Fatto") var fatto: Bool
    init() {}
    init(id: String, fatto: Bool) { self.id = id; self.fatto = fatto }
    func perform() async throws -> some IntentResult {
        await Spunte.unico.aggiungi(id, fatto ? "fatta" : "togli")
        await Spunte.unico.invia()
        return .result()
    }
}

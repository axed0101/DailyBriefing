import Foundation
import Security

enum Sito {
    static let casa: URL = {
        #if DEBUG
        // solo nelle prove: un server locale al posto del sito
        if let s = ProcessInfo.processInfo.environment["MYLIFE_URL"], let u = URL(string: s) { return u }
        #endif
        return URL(string: "https://mylife.alessioderosas01.workers.dev/")!
    }()
}

/// L'accesso a MyLife, condiviso tra l'app e i suoi widget nel portachiavi dell'iPhone.
/// Non è la password: è il gettone che il sito dà dopo l'accesso.
enum Accesso {
    static func leggi() -> String? { Cassetto.leggi("accesso").flatMap { String(data: $0, encoding: .utf8) } }
    @discardableResult static func salva(_ gettone: String?) -> OSStatus { Cassetto.salva("accesso", gettone.map { Data($0.utf8) }) }
}

/// Piccole cose condivise tra app e widget, nel portachiavi: l'accesso e ciò che aspetta la rete.
enum Cassetto {
    private static func base(_ nome: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "mylife", kSecAttrAccount as String: nome]
    }

    static func leggi(_ nome: String) -> Data? {
        var q = base(nome)
        q[kSecReturnData as String] = true
        var r: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &r) == errSecSuccess, let d = r as? Data else { return nil }
        return d
    }

    @discardableResult static func salva(_ nome: String, _ dati: Data?) -> OSStatus {
        SecItemDelete(base(nome) as CFDictionary)
        guard let dati else { return errSecSuccess }
        var q = base(nome)
        q[kSecValueData as String] = dati
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly // leggibile anche dal widget a telefono bloccato
        return SecItemAdd(q as CFDictionary, nil)
    }
}

struct Riepilogo: Codable {
    struct Voce: Codable, Identifiable {
        var id, e, n: String
        var stato: String?
        var fatti, di, val, obj: Int?
        /// icona, colore, unità, orario, sessione di allenamento e pagina da aprire: li manda il sito, da ciò che hai scelto nell'app
        var ic, col, u, ora, titolo, apre: String?

        /// si può segnare con un tocco dal widget (niente quantità, briefing o diario)
        var spunta: Bool?

        enum Stato { case daFare, fatto, saltato }
        var come: Stato {
            if let fatti, let di { return fatti >= di ? .fatto : .daFare }
            return stato == "fatto" ? .fatto : stato == "saltato" ? .saltato : .daFare
        }
        var avanzamento: String? {
            if let fatti, let di { return "\(fatti)/\(di)" }
            if let val, let obj { return "\(val)/\(obj)" }
            return nil
        }
        /// quanto ne è stato fatto, da 0 a 1; nil se è solo "fatto o no"
        var frazione: Double? {
            if let fatti, let di, di > 0 { return Double(fatti) / Double(di) }
            if let val, let obj, obj > 0 { return min(1, Double(val) / Double(obj)) }
            return nil
        }
        var dettaglio: String? {
            if let fatti, let di { return "\(fatti) di \(di) capitoli" }
            if let val, let obj { return "\(val) di \(obj) \(u ?? "")" }
            return nil
        }
    }
    struct Giorno: Codable, Identifiable {
        var data: String
        var pct: Int?
        var id: String { data }
        var iniziale: String {
            let f = DateFormatter()
            f.calendar = Calendar(identifier: .gregorian)
            f.locale = Locale(identifier: "it_IT")
            f.dateFormat = "yyyy-MM-dd"
            guard let d = f.date(from: data) else { return "" }
            f.dateFormat = "EEEEE"
            return f.string(from: d).uppercased()
        }
    }

    var data: String
    var fatti, totale, pct, serie: Int
    var voci: [Voce]
    var settimana: [Giorno]
    var libro: String?

    /// prima le cose da fare, poi le fatte, poi le saltate
    var inOrdine: [Voce] { [.daFare, .fatto, .saltato].flatMap { s in voci.filter { $0.come == s } } }
    /// da lunedì a domenica; i giorni che devono ancora venire sono vuoti
    var questaSettimana: [Giorno] {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "UTC")
        f.dateFormat = "yyyy-MM-dd"
        guard let oggi = f.date(from: data) else { return settimana }
        var c = Calendar(identifier: .gregorian)
        c.timeZone = f.timeZone
        let daLunedi = (c.component(.weekday, from: oggi) + 5) % 7
        return (0..<7).map { i in
            let g = f.string(from: oggi.addingTimeInterval(Double(i - daLunedi) * 86400))
            return settimana.first { $0.data == g } ?? Giorno(data: g, pct: nil)
        }
    }
    /// la prossima cosa da fare, in ordine di orario
    var prossima: Voce? { voci.first { $0.come == .daFare } }
    var completo: Bool { totale > 0 && fatti >= totale }

    /// il calendario del telefono: in viaggio il giorno è quello del posto, e il sito lo sa dall'intestazione X-Fuso
    static var qui: Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = .autoupdatingCurrent
        return c
    }
    func vale(il giorno: Date) -> Bool {
        let c = Self.qui.dateComponents([.year, .month, .day], from: giorno)
        return data == String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }

    enum Problema: Error { case accesso, rete }

    static func scarica() async throws -> Riepilogo {
        await Spunte.unico.invia()
        let (stato, d) = try await Sito.chiama("api/riepilogo")
        guard stato == 200 else { throw Problema.rete }
        UserDefaults.standard.set(d, forKey: "ultimo")
        return await Spunte.unico.applica(try JSONDecoder().decode(Riepilogo.self, from: d))
    }

    /// l'ultimo ricevuto, per quando manca la rete
    static func ultimo() -> Riepilogo? {
        UserDefaults.standard.data(forKey: "ultimo").flatMap { try? JSONDecoder().decode(Riepilogo.self, from: $0) }
    }

    static let esempio = Riepilogo(
        data: "2026-12-23", fatti: 2, totale: 6, pct: 48, serie: 4,
        voci: [
            Voce(id: "briefing", e: "📰", n: "Briefing", fatti: 5, di: 5, ic: "newspaper", col: "#F3B52F", ora: "08:00"),
            Voce(id: "yachtmaster", e: "⛵", n: "Yachtmaster", stato: "da fare", val: 45, obj: 90, ic: "compass", col: "#5CC0E6", u: "min", ora: "10:00"),
            Voce(id: "c_1", e: "🎥", n: "Video YouTube", stato: "fatto", ic: "video", col: "#5CD0C0", ora: "17:00", spunta: true),
            Voce(id: "allenamento", e: "🏋️", n: "Allenamento", stato: "da fare", ic: "dumbbell", col: "#FF8F6B", ora: "18:00", titolo: "Upper Pull", spunta: true),
            Voce(id: "lettura", e: "📖", n: "Lettura", stato: "da fare", val: 20, obj: 50, ic: "book-open", col: "#B7A2FF", u: "pagine", ora: "21:00"),
            Voce(id: "diario", e: "📓", n: "Diario", stato: "da fare", ic: "notebook-pen", col: "#F28DB2", ora: "21:30"),
        ],
        settimana: zip(17...23, [nil, 60, 80, 45, 100, 100, 48]).map { Giorno(data: "2026-12-\($0)", pct: $1) },
        libro: "Il vecchio e il mare")
}

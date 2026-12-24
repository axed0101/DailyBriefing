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
    private static let base: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "mylife", kSecAttrAccount as String: "accesso",
    ]

    static func leggi() -> String? {
        var q = base
        q[kSecReturnData as String] = true
        var r: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &r) == errSecSuccess, let d = r as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }

    @discardableResult static func salva(_ gettone: String?) -> OSStatus {
        SecItemDelete(base as CFDictionary)
        guard let gettone else { return errSecSuccess }
        var q = base
        q[kSecValueData as String] = Data(gettone.utf8)
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly // leggibile anche dal widget a telefono bloccato
        return SecItemAdd(q as CFDictionary, nil)
    }
}

struct Riepilogo: Codable {
    struct Voce: Codable, Identifiable {
        var id, e, n: String
        var stato: String?
        var fatti, di, val, obj: Int?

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
        /// la sezione di MyLife che si apre al tocco
        var apre: String {
            switch id {
            case "briefing": "/briefing/"
            case "yachtmaster": "/#/studio"
            case "allenamento", "lettura", "diario": "/#/\(id)"
            default: "/#/obiettivi"
            }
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
    var completo: Bool { totale > 0 && fatti >= totale }

    static var roma: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "Europe/Rome")!
        return c
    }()
    func vale(il giorno: Date) -> Bool {
        let c = Self.roma.dateComponents([.year, .month, .day], from: giorno)
        return data == String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }

    enum Problema: Error { case accesso, rete }

    static func scarica() async throws -> Riepilogo {
        guard let gettone = Accesso.leggi() else { throw Problema.accesso }
        var r = URLRequest(url: Sito.casa.appendingPathComponent("api/riepilogo"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        r.httpShouldHandleCookies = false
        r.setValue("mylife=\(gettone)", forHTTPHeaderField: "Cookie")
        let (d, risposta) = try await URLSession.shared.data(for: r)
        switch (risposta as? HTTPURLResponse)?.statusCode {
        case 200: break
        case 401: throw Problema.accesso
        default: throw Problema.rete
        }
        UserDefaults.standard.set(d, forKey: "ultimo")
        return try JSONDecoder().decode(Riepilogo.self, from: d)
    }

    /// l'ultimo ricevuto, per quando manca la rete
    static func ultimo() -> Riepilogo? {
        UserDefaults.standard.data(forKey: "ultimo").flatMap { try? JSONDecoder().decode(Riepilogo.self, from: $0) }
    }

    static let esempio = Riepilogo(
        data: "2026-12-23", fatti: 4, totale: 9, pct: 44, serie: 2,
        voci: [
            Voce(id: "briefing", e: "📰", n: "Briefing", fatti: 3, di: 5),
            Voce(id: "yachtmaster", e: "⛵", n: "Yachtmaster", stato: "saltato", val: 0, obj: 90),
            Voce(id: "allenamento", e: "🏋️", n: "Allenamento", stato: "fatto"),
            Voce(id: "lettura", e: "📖", n: "Lettura", stato: "da fare", val: 20, obj: 50),
            Voce(id: "diario", e: "📓", n: "Diario", stato: "da fare"),
            Voce(id: "c_1", e: "🎥", n: "Video YouTube", stato: "da fare"),
        ],
        settimana: zip(17...23, [nil, 60, 80, 45, 100, 100, 44]).map { Giorno(data: "2026-12-\($0)", pct: $1) },
        libro: "Il vecchio e il mare")
}

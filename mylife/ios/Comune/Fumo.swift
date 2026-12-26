import AppIntents
import SwiftUI
import WidgetKit

/// Le sigarette di oggi (sezione Fumo dell'app). Le tiene il sito: /api/fumo, src/fumo.js.
struct Fumo: Codable, Equatable {
    struct Giorno: Codable, Equatable { var limite: Int, libero: Bool }
    var data: String
    var n: Int
    var limite: Int
    var libero: Bool
    var domani: Giorno?

    var frazione: Double { limite > 0 ? min(1, Double(n) / Double(limite)) : n > 0 ? 1 : 0 }
    var oltre: Bool { !libero && n > limite }
    var frase: String {
        if libero { return "Oggi senza limite" }
        if n < limite { return limite - n == 1 ? "Ne resta 1" : "Ne restano \(limite - n)" }
        return n == limite ? "Sei al limite" : "\(n - limite) oltre il limite"
    }
    var colore: Color { oltre ? Tinta.rgb(0xFF8B7E) : Double(n) >= Double(limite) * 0.8 ? Tinta.rgb(0xFFB067) : Tinta.verde }

    static func giorno(_ d: Date) -> (data: String, ora: String) {
        let c = Riepilogo.roma.dateComponents([.year, .month, .day, .hour, .minute], from: d)
        return (String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!), String(format: "%02d:%02d", c.hour!, c.minute!))
    }
}

/// Il conto tenuto dal widget: l'ultimo saputo dal sito più le sigarette aggiunte con «+» e non ancora arrivate là.
/// Ognuna ha un suo nome: se si rimanda, il sito non la conta due volte.
actor ContoFumo {
    static let unico = ContoFumo()
    private struct Voce: Codable { var id, data, ora: String }
    private let ricordi = UserDefaults.standard
    private var coda: [Voce] {
        get { ricordi.data(forKey: "fumo-coda").flatMap { try? JSONDecoder().decode([Voce].self, from: $0) } ?? [] }
        set { ricordi.set(try? JSONEncoder().encode(newValue), forKey: "fumo-coda") }
    }
    private var ultimo: Fumo? {
        get { ricordi.data(forKey: "fumo").flatMap { try? JSONDecoder().decode(Fumo.self, from: $0) } }
        set { ricordi.set(try? JSONEncoder().encode(newValue), forKey: "fumo") }
    }

    func aggiungi() {
        let g = Fumo.giorno(.now)
        coda.append(Voce(id: UUID().uuidString.lowercased(), data: g.data, ora: g.ora))
    }

    /// manda al sito quello che manca e chiede il conto; senza rete resta tutto in coda per la volta dopo
    func allinea() async throws {
        for v in coda {
            let (stato, d) = try await chiama(["data": v.data, "k": "s:\(v.id)", "v": v.ora])
            guard stato == 200 || stato == 400 else { throw Riepilogo.Problema.rete }
            coda.removeAll { $0.id == v.id }
            if let f = try? JSONDecoder().decode(Fumo.self, from: d) { ultimo = f }
        }
        let (stato, d) = try await chiama(nil)
        guard stato == 200 else { throw Riepilogo.Problema.rete }
        ultimo = try JSONDecoder().decode(Fumo.self, from: d)
    }

    /// il conto in un certo momento: dopo mezzanotte si riparte da zero, con il limite del giorno nuovo
    func conto(_ quando: Date) -> Fumo? {
        guard var f = ultimo else { return nil }
        let oggi = Fumo.giorno(quando).data
        if f.data != oggi {
            let g = f.domani ?? .init(limite: f.limite, libero: false)
            f = Fumo(data: oggi, n: 0, limite: g.limite, libero: g.libero)
        }
        f.n += coda.filter { $0.data == oggi }.count
        return f
    }

    private func chiama(_ corpo: [String: String]?) async throws -> (Int, Data) {
        guard let gettone = Accesso.leggi() else { throw Riepilogo.Problema.accesso }
        var r = URLRequest(url: Sito.casa.appendingPathComponent("api/fumo"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
        r.httpShouldHandleCookies = false
        r.setValue("mylife=\(gettone)", forHTTPHeaderField: "Cookie")
        if let corpo {
            r.httpMethod = "POST"
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            r.httpBody = try JSONEncoder().encode(corpo)
        }
        let (d, risposta) = try await URLSession.shared.data(for: r)
        let stato = (risposta as? HTTPURLResponse)?.statusCode ?? 0
        if stato == 401 { throw Riepilogo.Problema.accesso }
        return (stato, d)
    }
}

/// il «+» del widget: conta una sigaretta senza aprire l'app
struct AggiungiSigaretta: AppIntent {
    static var title: LocalizedStringResource = "Aggiungi sigaretta"
    static var description = IntentDescription("Segna in MyLife una sigaretta fumata adesso.")
    func perform() async throws -> some IntentResult {
        await ContoFumo.unico.aggiungi()
        try? await ContoFumo.unico.allinea()
        return .result()
    }
}

struct PiccoloFumo: View {
    var f: Fumo
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .top) {
                HStack(spacing: 6) {
                    Image("ic-cigarette").resizable().frame(width: 18, height: 18)
                    Text("Oggi").font(.system(size: 13, weight: .medium))
                }
                .foregroundStyle(.white.opacity(0.8))
                Spacer(minLength: 0)
                Button(intent: AggiungiSigaretta()) {
                    Image("ic-plus").resizable().frame(width: 22, height: 22).foregroundStyle(Tinta.rgb(0x231800))
                        .frame(width: 44, height: 44).background(Tinta.sole, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Aggiungi sigaretta")
            }
            Spacer(minLength: 0)
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text("\(f.n)").font(.system(size: 42, weight: .bold)).monospacedDigit().foregroundStyle(.white)
                    .contentTransition(.numericText(value: Double(f.n))).invalidatableContent().widgetAccentable()
                if !f.libero { Text("di \(f.limite)").font(.system(size: 17, weight: .semibold)).foregroundStyle(.white.opacity(0.75)) }
            }
            .lineLimit(1).minimumScaleFactor(0.7)
            .accessibilityElement(children: .combine)
            Text(f.frase).font(.system(size: 13)).foregroundStyle(.white.opacity(0.8)).lineLimit(1).minimumScaleFactor(0.8)
            if !f.libero {
                GeometryReader { g in
                    ZStack(alignment: .leading) {
                        Capsule().fill(.white.opacity(0.18))
                        Capsule().fill(f.colore).frame(width: f.n > 0 ? max(7, g.size.width * f.frazione) : 0).widgetAccentable()
                    }
                }
                .frame(height: 7).padding(.top, 8).accessibilityHidden(true)
            }
        }
    }
}

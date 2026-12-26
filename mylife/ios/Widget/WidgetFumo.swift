import SwiftUI
import WidgetKit

private struct MomentoFumo: TimelineEntry {
    enum Cosa { case conto(Fumo), accedi, attesa }
    var date: Date
    var cosa: Cosa
}

private struct FornitoreFumo: TimelineProvider {
    private static let esempio = MomentoFumo(date: .now, cosa: .conto(Fumo(data: "", n: 4, limite: 10, libero: false)))
    func placeholder(in context: Context) -> MomentoFumo { Self.esempio }

    func getSnapshot(in context: Context, completion: @escaping (MomentoFumo) -> Void) {
        if context.isPreview { return completion(Self.esempio) }
        Task { completion(await adesso()) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MomentoFumo>) -> Void) {
        Task {
            var voci = [await adesso()]
            let mezzanotte = Riepilogo.roma.date(byAdding: .day, value: 1, to: Riepilogo.roma.startOfDay(for: .now))!
            if case .conto = voci[0].cosa, let f = await ContoFumo.unico.conto(mezzanotte.addingTimeInterval(1)) { voci.append(MomentoFumo(date: mezzanotte, cosa: .conto(f))) }
            completion(Timeline(entries: voci, policy: .after(min(Date.now.addingTimeInterval(1800), mezzanotte.addingTimeInterval(60)))))
        }
    }

    private func adesso() async -> MomentoFumo {
        do { try await ContoFumo.unico.allinea() }
        catch Riepilogo.Problema.accesso { return MomentoFumo(date: .now, cosa: .accedi) }
        catch {} // senza rete: l'ultimo conto più quelle in coda
        return MomentoFumo(date: .now, cosa: await ContoFumo.unico.conto(.now).map { .conto($0) } ?? .attesa)
    }
}

struct WidgetFumo: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "fumo", provider: FornitoreFumo()) { m in
            Group {
                switch m.cosa {
                case .conto(let f): PiccoloFumo(f: f)
                case .accedi: Messaggio(titolo: "Fumo", testo: "Apri l'app per accedere")
                case .attesa: Messaggio(titolo: "Fumo", testo: "Dati in arrivo")
                }
            }
            .containerBackground(for: .widget) { LuceFumo(oltre: { if case .conto(let f) = m.cosa { return f.oltre }; return false }()) }
            .widgetURL(apri("/#/fumo"))
        }
        .configurationDisplayName("Fumo")
        .description("Le sigarette di oggi e il limite, con il tasto per aggiungerne una.")
        .supportedFamilies([.systemSmall])
    }
}

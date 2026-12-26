import SwiftUI
import WidgetKit

struct Momento: TimelineEntry {
    enum Cosa { case dati(Riepilogo), accedi, attesa }
    var date: Date
    var cosa: Cosa
}

struct Fornitore: TimelineProvider {
    func placeholder(in context: Context) -> Momento { Momento(date: .now, cosa: .dati(.esempio)) }

    func getSnapshot(in context: Context, completion: @escaping (Momento) -> Void) {
        if context.isPreview { return completion(placeholder(in: context)) }
        Task { completion(await adesso()) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Momento>) -> Void) {
        Task {
            let ora = await adesso()
            // a mezzanotte i dati di oggi non valgono più: si passa al giorno nuovo e si richiede il riepilogo
            let mezzanotte = Riepilogo.roma.date(byAdding: .day, value: 1, to: Riepilogo.roma.startOfDay(for: ora.date))!
            // il piccolo passa da «Alle 18:00» ad «Adesso» quando arriva l'ora
            var cambi: [Momento] = []
            if case .dati(let r) = ora.cosa {
                let orari = Set(r.voci.filter { $0.come == .daFare }.compactMap(\.ora)).sorted()
                cambi = orari.compactMap { o in
                    let p = o.split(separator: ":").compactMap { Int($0) }
                    guard p.count == 2, let d = Riepilogo.roma.date(bySettingHour: p[0], minute: p[1], second: 0, of: ora.date), d > ora.date else { return nil }
                    return Momento(date: d, cosa: ora.cosa)
                }
            }
            let voci = [ora] + cambi + [Momento(date: mezzanotte, cosa: { if case .accedi = ora.cosa { return .accedi }; return .attesa }())]
            completion(Timeline(entries: voci, policy: .after(min(ora.date.addingTimeInterval(1800), mezzanotte.addingTimeInterval(60)))))
        }
    }

    private func adesso() async -> Momento {
        do { return Momento(date: .now, cosa: .dati(try await Riepilogo.scarica())) }
        catch Riepilogo.Problema.accesso { return Momento(date: .now, cosa: .accedi) }
        catch {
            if let u = Riepilogo.ultimo(), u.vale(il: .now) { return Momento(date: .now, cosa: .dati(await Spunte.unico.applica(u))) }
            return Momento(date: .now, cosa: .attesa)
        }
    }
}

struct VistaWidget: View {
    @Environment(\.widgetFamily) private var misura
    var m: Momento

    var body: some View {
        contenuto
            .containerBackground(for: .widget) { if misura == .systemSmall, case .dati(let r) = m.cosa { Luce(r: r) } else { Tinta.fondo } }
            .widgetURL(apri(meta))
    }

    /// il piccolo mostra una cosa sola: il tocco apre quella
    private var meta: String {
        if misura == .systemSmall || misura == .accessoryRectangular, case .dati(let r) = m.cosa { return r.prossima?.apre ?? "/#/" }
        return "/#/"
    }

    @ViewBuilder private var contenuto: some View {
        switch m.cosa {
        case .dati(let r):
            switch misura {
            case .systemMedium: Medio(r: r)
            case .systemLarge: Grande(r: r)
            case .accessoryCircular:
                Gauge(value: Double(r.fatti), in: 0...Double(max(1, r.totale))) { Text("Oggi") } currentValueLabel: { Text("\(r.fatti)") }
                    .gaugeStyle(.accessoryCircularCapacity)
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 2) {
                    if let v = r.prossima {
                        Text(v.titolo ?? v.n).font(.headline).lineLimit(1).widgetAccentable()
                        Text([v.ora, v.dettaglio].compactMap { $0 }.joined(separator: " · ")).lineLimit(1)
                    } else { Text(r.completo ? "Tutto fatto" : "MyLife").font(.headline).widgetAccentable() }
                    ProgressView(value: Double(r.pct), total: 100)
                }
            case .accessoryInline: Text("MyLife \(r.fatti) di \(r.totale)")
            default: Piccolo(r: r, ora: m.date)
            }
        case .accedi: vuoto("MyLife", "Apri l'app per accedere")
        case .attesa: vuoto("MyLife", "Dati di oggi in arrivo")
        }
    }

    @ViewBuilder private func vuoto(_ t: String, _ s: String) -> some View {
        switch misura {
        case .accessoryCircular: Image(systemName: "checkmark.circle")
        case .accessoryRectangular: Text("\(t)\n\(s)").font(.caption)
        case .accessoryInline: Text(t)
        default: Messaggio(titolo: t, testo: s)
        }
    }
}

@main
struct TuttiIWidget: WidgetBundle {
    var body: some Widget {
        MyLifeWidget()
        WidgetFumo()
        AttivitaAllenamento()
        AttivitaStudio()
    }
}

struct MyLifeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "oggi", provider: Fornitore()) { VistaWidget(m: $0) }
            .configurationDisplayName("MyLife oggi")
            .description("La prossima cosa da fare, gli obiettivi di oggi e la settimana.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

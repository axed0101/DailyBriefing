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
            let voci = [ora, Momento(date: mezzanotte, cosa: { if case .accedi = ora.cosa { return .accedi }; return .attesa }())]
            completion(Timeline(entries: voci, policy: .after(min(ora.date.addingTimeInterval(1800), mezzanotte.addingTimeInterval(60)))))
        }
    }

    private func adesso() async -> Momento {
        do { return Momento(date: .now, cosa: .dati(try await Riepilogo.scarica())) }
        catch Riepilogo.Problema.accesso { return Momento(date: .now, cosa: .accedi) }
        catch {
            if let u = Riepilogo.ultimo(), u.vale(il: .now) { return Momento(date: .now, cosa: .dati(u)) }
            return Momento(date: .now, cosa: .attesa)
        }
    }
}

struct VistaWidget: View {
    @Environment(\.widgetFamily) private var misura
    var m: Momento

    var body: some View {
        contenuto
            .containerBackground(for: .widget) { Tinta.fondo }
            .widgetURL(apri("/#/"))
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
                    Text("MyLife 🔥 \(r.serie)").font(.headline)
                    Text("\(r.fatti) di \(r.totale) obiettivi")
                    ProgressView(value: Double(r.fatti), total: Double(max(1, r.totale)))
                }
            case .accessoryInline: Text("MyLife \(r.fatti) di \(r.totale)")
            default: Piccolo(r: r)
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
        AttivitaAllenamento()
    }
}

struct MyLifeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "oggi", provider: Fornitore()) { VistaWidget(m: $0) }
            .configurationDisplayName("MyLife oggi")
            .description("Gli obiettivi di oggi, la serie e la settimana.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

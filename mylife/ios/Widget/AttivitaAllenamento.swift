import ActivityKit
import SwiftUI
import WidgetKit

/// L'allenamento in corso sulla schermata di blocco e nella Dynamic Island.
struct AttivitaAllenamento: Widget {
    private static let corallo = Tinta.rgb(0xFF8F6B)

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: Allenamento.self) { c in
            Blocco(c: c)
                .padding(16)
                .activityBackgroundTint(Tinta.rgb(0x1B2A39))
                .activitySystemActionForegroundColor(Tinta.testo)
                .widgetURL(apri("/#/allenamento"))
        } dynamicIsland: { c in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: "dumbbell.fill").foregroundStyle(Self.corallo).padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Tempo(c: c).font(.system(size: 28, weight: .bold)).frame(maxWidth: 110, alignment: .trailing)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 8) {
                        Testi(c: c)
                        Barra(c: c)
                    }
                }
            } compactLeading: {
                Image(systemName: "dumbbell.fill").foregroundStyle(Self.corallo)
            } compactTrailing: {
                Tempo(c: c).font(.system(size: 14, weight: .semibold)).frame(maxWidth: 48)
            } minimal: {
                Image(systemName: c.finito ? "bell.fill" : "dumbbell.fill").foregroundStyle(c.finito ? Tinta.sole : Self.corallo)
            }
            .widgetURL(apri("/#/allenamento"))
        }
    }
}

private extension ActivityViewContext<Allenamento> {
    /// il conto alla rovescia è arrivato a zero mentre l'app era sospesa
    var finito: Bool { state.recupero != nil && isStale }
}

private struct Blocco: View {
    var c: ActivityViewContext<Allenamento>
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .center, spacing: 12) {
                Testi(c: c)
                Spacer(minLength: 0)
                Tempo(c: c).font(.system(size: 40, weight: .bold)).frame(maxWidth: 150, alignment: .trailing)
            }
            Barra(c: c)
        }
    }
}

private struct Testi: View {
    var c: ActivityViewContext<Allenamento>
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(c.finito ? "Recupero finito" : c.state.recupero != nil ? "Recupero" : "Allenamento in corso")
                .font(.system(size: 14, weight: .medium)).foregroundStyle(c.finito ? Tinta.sole : Tinta.grigio)
            Text(c.state.recupero != nil && !c.state.prossimo.isEmpty ? c.state.prossimo : c.attributes.titolo)
                .font(.system(size: 17, weight: .semibold)).foregroundStyle(Tinta.testo).lineLimit(2)
        }
    }
}

/// il recupero che scende, oppure il cronometro dell'allenamento che sale
private struct Tempo: View {
    var c: ActivityViewContext<Allenamento>
    var body: some View {
        Group {
            if c.finito { Text("0:00").foregroundStyle(Tinta.sole) }
            else if let r = c.state.recupero { Text(timerInterval: r.range, countsDown: true).foregroundStyle(Tinta.testo) }
            else { Text(c.attributes.inizio, style: .timer).foregroundStyle(Tinta.testo) }
        }
        .monospacedDigit().multilineTextAlignment(.trailing).lineLimit(1).minimumScaleFactor(0.6)
    }
}

private struct Barra: View {
    var c: ActivityViewContext<Allenamento>
    var body: some View {
        if let r = c.state.recupero, !c.finito {
            ProgressView(timerInterval: r.range, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }.tint(Tinta.sole)
        }
    }
}

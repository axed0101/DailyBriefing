import ActivityKit
import SwiftUI
import WidgetKit

/// Il timer di studio sulla schermata di blocco e nella Dynamic Island.
struct AttivitaStudio: Widget {
    private static let mare = Tinta.rgb(0x5CC0E6)

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: Studio.self) { c in
            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 12) {
                    TestiStudio(c: c)
                    Spacer(minLength: 0)
                    TempoStudio(c: c).font(.system(size: 40, weight: .bold)).frame(maxWidth: 150, alignment: .trailing)
                }
                BarraStudio(c: c)
            }
            .padding(16)
            .activityBackgroundTint(Tinta.rgb(0x1B2A39))
            .activitySystemActionForegroundColor(Tinta.testo)
            .widgetURL(apri("/#/studio"))
        } dynamicIsland: { c in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Image(systemName: "book.fill").foregroundStyle(Self.mare).padding(.leading, 4) }
                DynamicIslandExpandedRegion(.trailing) { TempoStudio(c: c).font(.system(size: 28, weight: .bold)).frame(maxWidth: 110, alignment: .trailing) }
                DynamicIslandExpandedRegion(.bottom) { VStack(alignment: .leading, spacing: 8) { TestiStudio(c: c); BarraStudio(c: c) } }
            } compactLeading: {
                Image(systemName: c.state.pausa ? "cup.and.saucer.fill" : "book.fill").foregroundStyle(Self.mare)
            } compactTrailing: {
                TempoStudio(c: c).font(.system(size: 14, weight: .semibold)).frame(maxWidth: 48)
            } minimal: {
                Image(systemName: c.isStale ? "bell.fill" : "book.fill").foregroundStyle(c.isStale ? Tinta.sole : Self.mare)
            }
            .widgetURL(apri("/#/studio"))
        }
    }
}

private struct TestiStudio: View {
    var c: ActivityViewContext<Studio>
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(c.isStale ? (c.state.pausa ? "Pausa finita" : "Sessione finita") : c.state.pausa ? "Pausa" : "Sessione in corso")
                .font(.system(size: 14, weight: .medium)).foregroundStyle(c.isStale ? Tinta.sole : Tinta.grigio)
            Text(c.attributes.nome).font(.system(size: 17, weight: .semibold)).foregroundStyle(Tinta.testo).lineLimit(1)
        }
    }
}

private struct TempoStudio: View {
    var c: ActivityViewContext<Studio>
    var body: some View {
        Group {
            if c.isStale { Text("0:00").foregroundStyle(Tinta.sole) }
            else { Text(timerInterval: c.state.range, countsDown: true).foregroundStyle(Tinta.testo) }
        }
        .monospacedDigit().multilineTextAlignment(.trailing).lineLimit(1).minimumScaleFactor(0.6)
    }
}

private struct BarraStudio: View {
    var c: ActivityViewContext<Studio>
    var body: some View {
        if !c.isStale { ProgressView(timerInterval: c.state.range, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }.tint(Tinta.sole) }
    }
}

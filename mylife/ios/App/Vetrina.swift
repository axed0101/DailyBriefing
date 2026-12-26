#if DEBUG
import SwiftUI

/// Solo per le prove: mostra i widget nelle loro misure, con i dati d'esempio o con quelli del server (MYLIFE_VETRINA=vera).
struct Vetrina: View {
    var vera: Bool
    @State private var r: Riepilogo? = nil
    @State private var errore = ""
    var body: some View {
        ScrollView {
            VStack(spacing: 14) {
                if let r {
                    riquadro(158, 158, AnyView(Luce(r: r))) { Piccolo(r: r) }
                    riquadro(338, 158) { Medio(r: r) }
                    riquadro(338, 354) { Grande(r: r) }
                    Text("vetrina pronta").font(.caption2)
                } else { Text("errore: \(errore)") }
            }
        }
        .task {
            if !vera { r = .esempio; return }
            do { r = try await Riepilogo.scarica() } catch { errore = "\(error)" }
        }
    }
    private func riquadro<V: View>(_ w: CGFloat, _ h: CGFloat, _ fondo: AnyView = AnyView(Tinta.fondo), @ViewBuilder _ v: () -> V) -> some View {
        v().padding(16).frame(width: w, height: h).background(fondo).clipShape(RoundedRectangle(cornerRadius: 24))
            .overlay(RoundedRectangle(cornerRadius: 24).stroke(.white.opacity(0.15)))
    }
}

/// Solo per le prove: avvia un allenamento con un recupero di un minuto, per fotografare isola, schermata di blocco e avviso.
struct VetrinaRecupero: View {
    @State private var avviato = false
    var body: some View {
        Text(avviato ? "recupero avviato" : "…").task {
            Recupero.unico.inizia(.now.addingTimeInterval(-1450), titolo: "Day 3 – Upper Pull")
            Recupero.unico.parte(da: .now, a: .now.addingTimeInterval(75), esercizio: "Rematore bilanciere · serie 2 fatta", prossimo: "Serie 3 · Rematore bilanciere")
            try? await Task.sleep(nanoseconds: 2_000_000_000)
            avviato = true
        }
    }
}
#endif

#if DEBUG
import SwiftUI
import UserNotifications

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

/// Solo per le prove: il widget Fumo con i dati del server, dove il «+» funziona davvero, e nei suoi casi.
struct VetrinaFumo: View {
    @State private var f: Fumo?
    private func prova(_ n: Int, _ libero: Bool = false) -> Fumo { Fumo(data: "", n: n, limite: 10, libero: libero) }
    var body: some View {
        VStack(spacing: 16) {
            if let f { riquadro(f).accessibilityElement(children: .contain).accessibilityIdentifier("vero"); Text("conto \(f.n)").font(.caption2) }
            HStack(spacing: 16) { riquadro(prova(0)); riquadro(prova(8)) }
            HStack(spacing: 16) { riquadro(prova(12)); riquadro(prova(5, true)) }
        }
        .task {
            while !Task.isCancelled {
                try? await ContoFumo.unico.allinea()
                f = await ContoFumo.unico.conto(.now)
                try? await Task.sleep(nanoseconds: 700_000_000)
            }
        }
    }
    private func riquadro(_ f: Fumo) -> some View {
        PiccoloFumo(f: f).padding(16).frame(width: 158, height: 158).background(LuceFumo(oltre: f.oltre)).clipShape(RoundedRectangle(cornerRadius: 24))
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

/// Solo per le prove: programma il piano del server, avvia il timer di studio e fa arrivare un promemoria con i suoi tasti.
struct VetrinaAvvisi: View {
    @State private var testo = "…"
    @State private var fatta = false
    var body: some View {
        VStack { Text(testo); if fatta { Text("allenamento segnato") } }.task {
            await Avvisi.chiediSeMai()
            let esito = await Avvisi.unico.aggiorna()
            let centro = UNUserNotificationCenter.current(), n = await centro.pendingNotificationRequests().filter { $0.identifier.hasPrefix("piano.") }.count
            TimerStudio.unico.parte(nome: "Yachtmaster", pausa: false, da: .now, a: .now.addingTimeInterval(1500))
            let oggi = Fumo.giorno(.now).data, c = UNMutableNotificationContent()
            c.title = "Allenamento: Upper Pull"
            c.body = "Da fare oggi."
            c.categoryIdentifier = "obiettivo"
            c.userInfo = ["id": "\(oggi).allenamento", "url": "/#/allenamento"]
            try? await centro.add(UNNotificationRequest(identifier: "piano.prova", content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 14, repeats: false)))
            testo = esito == nil ? "piano mancato" : n > 0 ? "piano pronto" : "piano vuoto"
            while !Task.isCancelled {
                if let (s, d) = try? await Sito.chiama("api/docs/giorni/\(oggi)"), s == 200, String(decoding: d, as: UTF8.self).contains("\"allenamento\":true") { fatta = true }
                try? await Task.sleep(nanoseconds: 1_500_000_000)
            }
        }
    }
}
#endif

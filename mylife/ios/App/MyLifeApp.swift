import Combine
import SwiftUI
import WidgetKit

// L'app è un guscio: apre MyLife dal sito a tutto schermo. Pagine, dati e password restano sul sito,
// quindi le modifiche a MyLife arrivano senza una nuova versione dell'app.
// Senza rete il sito si apre dalla copia salvata dal suo service worker (mylife/public/mylife-sw.js).
@main
struct MyLifeApp: App {
    @Environment(\.scenePhase) private var fase
    @State private var sito = SitoController()
    @StateObject private var blocco = Blocco.unico

    @StateObject private var avvisi = Avvisi.unico

    init() {
        Avvisi.unico.prepara()
        Scorciatoie.updateAppShortcutParameters() // registra subito le frasi di Siri
    }

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color("Fondo").ignoresSafeArea()
                contenuto
                if blocco.coperta { Coperta(blocco: blocco) }
            }
            .preferredColorScheme(.dark)
            .onOpenURL { sito.apri(collegamento: $0) } // tocco su un widget
            .onReceive(avvisi.$daAprire.compactMap { $0 }) { sito.apri(collegamento: $0); Task { avvisi.daAprire = nil } } // tocco su una notifica
        }
        .onChange(of: fase, initial: true) { _, f in
            blocco.cambia(f)
            // uscendo dall'app i widget si aggiornano con quello che hai appena spuntato
            if f == .background { sito.aggiornaWidget() }
            if f == .active { Task { await avvisi.aggiorna(); try? await ContoFumo.unico.allinea() } }
        }
        .backgroundTask(.appRefresh(Avvisi.compito)) {
            Avvisi.prenota()
            await Avvisi.unico.aggiorna()
        }
    }

    @ViewBuilder private var contenuto: some View {
        #if DEBUG
        if let v = ProcessInfo.processInfo.environment["MYLIFE_VETRINA"] { if v == "recupero" { VetrinaRecupero() } else if v == "fumo" { VetrinaFumo() } else if v == "avvisi" { VetrinaAvvisi() } else { Vetrina(vera: v == "vera") } } else { web }
        #else
        web
        #endif
    }

    private var web: some View {
        VistaSito(controller: sito)
            .ignoresSafeArea(.container, edges: .bottom)
            .ignoresSafeArea(.keyboard)
    }
}

struct VistaSito: UIViewControllerRepresentable {
    let controller: SitoController
    func makeUIViewController(context: Context) -> SitoController { controller }
    func updateUIViewController(_ c: SitoController, context: Context) {}
}

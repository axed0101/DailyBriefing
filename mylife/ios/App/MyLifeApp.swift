import SwiftUI

// L'app è un guscio: apre MyLife dal sito a tutto schermo. Pagine, dati e password restano sul sito,
// quindi le modifiche a MyLife arrivano senza una nuova versione dell'app.
// Senza rete il sito si apre dalla copia salvata dal suo service worker (mylife/public/mylife-sw.js).
@main
struct MyLifeApp: App {
    var body: some Scene {
        WindowGroup {
            ZStack {
                Color("Fondo").ignoresSafeArea()
                Sito()
                    .ignoresSafeArea(.container, edges: .bottom)
                    .ignoresSafeArea(.keyboard)
            }
            .preferredColorScheme(.dark)
        }
    }
}

struct Sito: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> SitoController { SitoController() }
    func updateUIViewController(_ c: SitoController, context: Context) {}
}

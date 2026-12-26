import LocalAuthentication
import SwiftUI

/// Blocco con Face ID (o Touch ID, o il codice dell'iPhone). Si attiva da MyLife › Impostazioni › Sicurezza.
@MainActor
final class Blocco: ObservableObject {
    static let unico = Blocco()
    private static let chiave = "blocco"
    private static let tregua: TimeInterval = 60 // tornando entro un minuto non lo richiede

    @Published private(set) var coperta: Bool
    @Published private(set) var chiuso: Bool
    private var uscita: Date?
    private var inCorso = false
    private var chiediSubito = true // una volta per apertura: se annulli resta il pulsante, senza insistere

    var attivo: Bool { UserDefaults.standard.bool(forKey: Self.chiave) }

    private init() {
        let a = UserDefaults.standard.bool(forKey: Self.chiave)
        coperta = a
        chiuso = a
    }

    /// come si chiama sul telefono in uso
    var nome: String {
        let c = LAContext()
        _ = c.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)
        switch c.biometryType {
        case .faceID: return "Face ID"
        case .touchID: return "Touch ID"
        default: return "il codice"
        }
    }

    func cambia(_ fase: ScenePhase) {
        guard attivo else { return }
        switch fase {
        case .active:
            if let u = uscita, Date.now.timeIntervalSince(u) > Self.tregua { chiuso = true }
            uscita = nil
            if !chiuso { coperta = false } else if chiediSubito { chiediSubito = false; Task { await apri() } }
        case .background:
            if uscita == nil { uscita = .now }
            chiediSubito = true
            coperta = true
        default:
            // nel selettore delle app non si vede il contenuto; durante Face ID l'app passa di qui
            if !inCorso { coperta = true }
        }
    }

    func apri() async {
        guard chiuso, !inCorso else { return }
        if await chiedi("Apri MyLife") {
            chiuso = false
            coperta = false
        }
    }

    /// per attivarlo e per toglierlo serve riconoscersi
    func imposta(_ v: Bool) async {
        guard v != attivo, await chiedi(v ? "Attiva il blocco di MyLife" : "Togli il blocco di MyLife") else { return }
        UserDefaults.standard.set(v, forKey: Self.chiave)
        chiuso = false
        coperta = false
    }

    private func chiedi(_ motivo: String) async -> Bool {
        inCorso = true
        defer { inCorso = false }
        let c = LAContext()
        var e: NSError?
        guard c.canEvaluatePolicy(.deviceOwnerAuthentication, error: &e) else {
            // l'iPhone non ha più un codice: non c'è niente con cui riconoscersi, meglio non chiudere fuori il proprietario
            return e?.code == LAError.passcodeNotSet.rawValue && attivo
        }
        return (try? await c.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: motivo)) ?? false
    }
}

struct Coperta: View {
    @ObservedObject var blocco: Blocco
    var body: some View {
        ZStack {
            Color("Fondo").ignoresSafeArea()
            VStack(spacing: 18) {
                Image(systemName: "lock.fill").font(.system(size: 34, weight: .semibold)).foregroundStyle(.secondary)
                Text("MyLife").font(.title.bold())
                if blocco.chiuso {
                    Button("Sblocca") { Task { await blocco.apri() } }
                        .buttonStyle(.borderedProminent).buttonBorderShape(.capsule).controlSize(.large)
                        .tint(Color(red: 0.95, green: 0.71, blue: 0.18)).foregroundStyle(.black)
                }
            }
        }
    }
}

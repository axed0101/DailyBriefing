import ActivityKit
import Foundation
import UserNotifications

/// Il timer di studio fuori dall'app. Lo comanda la pagina (pomoSave in public/nuova.js), che resta la fonte.
final class TimerStudio {
    static let unico = TimerStudio()
    static let avviso = "studio"
    private var coda: Task<Void, Never>?

    func parte(nome: String, pausa: Bool, da inizio: Date, a fine: Date) {
        guard fine > .now else { return ferma() }
        inCoda {
            let c = ActivityContent(state: Studio.ContentState(pausa: pausa, inizio: inizio, fine: fine), staleDate: fine)
            let aperte = Activity<Studio>.activities.filter { ($0.activityState == .active || $0.activityState == .stale) && $0.attributes.nome == nome }
            if let a = aperte.first { await a.update(c) } else {
                await Self.chiudi()
                if ActivityAuthorizationInfo().areActivitiesEnabled {
                    do { _ = try Activity.request(attributes: Studio(nome: nome), content: c) } catch { print("timer non mostrato: \(error)") }
                }
            }
            await Avvisi.chiediSeMai()
            let n = UNMutableNotificationContent()
            n.title = pausa ? "Pausa finita" : "Sessione finita"
            n.body = pausa ? "Si riparte con \(nome)." : "\(nome): prenditi una pausa."
            n.sound = .default
            n.userInfo = ["url": "/#/studio"]
            try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: Self.avviso, content: n, trigger: UNTimeIntervalNotificationTrigger(timeInterval: max(1, fine.timeIntervalSinceNow), repeats: false)))
        }
    }

    func ferma() {
        inCoda {
            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.avviso])
            await Self.chiudi()
        }
    }

    private static func chiudi() async { for a in Activity<Studio>.activities { await a.end(nil, dismissalPolicy: .immediate) } }

    private func inCoda(_ fai: @escaping () async -> Void) {
        let prima = coda
        coda = Task { await prima?.value; await fai() }
    }
}

import ActivityKit
import Foundation
import UserNotifications

/// Il recupero tra le serie fuori dall'app: conto alla rovescia sulla schermata di blocco e avviso alla fine.
/// Lo comanda la pagina Allenamento del sito, che resta la fonte: qui non si decide niente.
final class Recupero: NSObject, UNUserNotificationCenterDelegate {
    static let unico = Recupero()
    private static let avviso = "recupero"
    private var stato = Allenamento.ContentState()
    /// i cambi vanno applicati uno alla volta, nell'ordine in cui arrivano
    private var coda: Task<Void, Never>?

    func inizia(_ inizio: Date, titolo: String) {
        stato = .init()
        inCoda { [stato] in
            await Self.chiudi()
            Self.apri(titolo: titolo, inizio: inizio, stato)
            await Self.permesso()
        }
    }

    /// recupero nuovo, oppure allungato o accorciato (−15 / +15): in quel caso manca l'inizio
    func parte(da inizio: Date?, a fine: Date, esercizio: String, prossimo: String) {
        guard fine > .now else { return ferma() }
        stato = .init(recupero: .init(inizio: inizio ?? stato.recupero?.inizio ?? .now, fine: fine), esercizio: esercizio, prossimo: prossimo)
        inCoda { [stato] in
            await Self.mostra(stato)
            await Self.permesso()
            await Self.programma(fine, prossimo)
        }
    }

    func ferma() {
        stato.recupero = nil
        inCoda { [stato] in
            Self.togliAvviso()
            // l'attività resta, con il solo cronometro dell'allenamento; se non c'è non serve crearla
            for a in Activity<Allenamento>.activities { await a.update(.init(state: stato, staleDate: nil)) }
        }
    }

    func termina() {
        stato = .init()
        inCoda {
            Self.togliAvviso()
            await Self.chiudi()
        }
    }

    private func inCoda(_ fai: @escaping () async -> Void) {
        let prima = coda
        coda = Task { await prima?.value; await fai() }
    }

    // ---- schermata di blocco

    private static func apri(titolo: String, inizio: Date, _ s: Allenamento.ContentState) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        do { _ = try Activity.request(attributes: Allenamento(titolo: titolo, inizio: inizio), content: .init(state: s, staleDate: s.recupero?.fine)) }
        catch { print("attività non avviata: \(error)") }
    }

    private static func mostra(_ s: Allenamento.ContentState) async {
        // alla scadenza iOS segna l'attività come superata: la vista passa da sola a «Recupero finito», anche ad app sospesa
        let c = ActivityContent(state: s, staleDate: s.recupero?.fine)
        let aperte = Activity<Allenamento>.activities.filter { $0.activityState == .active || $0.activityState == .stale }
        if aperte.isEmpty { apri(titolo: "Allenamento", inizio: .now, s) }
        for a in aperte { await a.update(c) }
    }

    private static func chiudi() async {
        for a in Activity<Allenamento>.activities { await a.end(nil, dismissalPolicy: .immediate) }
    }

    // ---- avviso alla fine

    private static func permesso() async {
        let centro = UNUserNotificationCenter.current()
        if await centro.notificationSettings().authorizationStatus == .notDetermined { _ = try? await centro.requestAuthorization(options: [.alert, .sound]) }
    }

    private static func programma(_ fine: Date, _ prossimo: String) async {
        let manca = fine.timeIntervalSinceNow
        guard manca > 0.5 else { return }
        let c = UNMutableNotificationContent()
        c.title = "Recupero finito"
        c.body = prossimo
        c.sound = .default
        // stesso nome: un recupero allungato o accorciato sostituisce l'avviso di prima
        try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: avviso, content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: manca, repeats: false)))
    }

    private static func togliAvviso() {
        let centro = UNUserNotificationCenter.current()
        centro.removePendingNotificationRequests(withIdentifiers: [avviso])
        centro.removeDeliveredNotifications(withIdentifiers: [avviso])
    }

    /// con l'app aperta suona già la pagina: l'avviso del recupero non serve
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions {
        n.request.identifier == Self.avviso ? [] : [.banner, .sound]
    }
}

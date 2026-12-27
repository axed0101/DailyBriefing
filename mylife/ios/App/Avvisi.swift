import BackgroundTasks
import Foundation
import UserNotifications
import WidgetKit

/// Le notifiche di MyLife. Il sito prepara il piano dei prossimi giorni (src/avvisi.js), l'app lo programma sull'iPhone:
/// da lì arrivano anche senza rete, con i tasti «Fatta», «Tra un'ora» e «Salta oggi».
@MainActor
final class Avvisi: NSObject, ObservableObject {
    static let unico = Avvisi()
    nonisolated static let compito = "app.mylife.personale.avvisi"
    private static let prefisso = "piano.", dopo = "dopo."
    nonisolated private static var centro: UNUserNotificationCenter { .current() }

    /// la pagina da aprire dopo il tocco su una notifica
    @Published var daAprire: URL?
    /// una spunta data da una notifica: la pagina, se è aperta, rilegge i dati
    var cambiato: () -> Void = {}
    private var inCorso: Task<Set<String>?, Never>?

    struct Piano: Decodable {
        struct Voce: Decodable { var id, titolo, testo, data, ora, url, cat: String }
        var voci: [Voce]
        var fatti: [String]
    }

    func prepara() {
        Self.centro.delegate = self
        Spunte.dopo = { await Avvisi.unico.aggiorna(); await MainActor.run { Avvisi.unico.cambiato() } }
        let fatta = UNNotificationAction(identifier: "fatta", title: "Fatta", icon: .init(systemImageName: "checkmark")),
            tra = UNNotificationAction(identifier: "dopo", title: "Tra un'ora", icon: .init(systemImageName: "clock")),
            salta = UNNotificationAction(identifier: "salta", title: "Salta oggi", icon: .init(systemImageName: "forward.end"))
        Self.centro.setNotificationCategories([
            UNNotificationCategory(identifier: "obiettivo", actions: [fatta, tra, salta], intentIdentifiers: []),
            UNNotificationCategory(identifier: "fatta", actions: [fatta, tra], intentIdentifiers: []),
        ])
    }

    // ---- permesso

    nonisolated static func stato() async -> String {
        switch await centro.notificationSettings().authorizationStatus {
        case .authorized, .provisional, .ephemeral: return "si"
        case .notDetermined: return "mai"
        default: return "no"
        }
    }
    nonisolated static func chiediSeMai() async {
        if await stato() == "mai" { _ = try? await centro.requestAuthorization(options: [.alert, .sound, .badge]) }
    }

    /// quello che chiede la pagina Notifiche
    func richiesta(_ m: [String: Any]) async -> [String: Any] {
        if m["chiedi"] as? Bool == true { await Self.chiediSeMai() }
        if m["prova"] as? Bool == true { await prova() }
        if m["chiedi"] as? Bool == true || m["aggiorna"] as? Bool == true { Task { await aggiorna() } }
        return ["stato": await Self.stato()]
    }

    private func prova() async {
        let c = UNMutableNotificationContent()
        c.title = "MyLife"
        c.body = "Le notifiche funzionano."
        c.sound = .default
        try? await Self.centro.add(UNNotificationRequest(identifier: "prova", content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)))
    }

    // ---- piano

    /// manda le spunte in coda, scarica il piano e lo programma. Restituisce ciò che oggi è già fatto; nil senza rete o senza permesso
    @discardableResult func aggiorna() async -> Set<String>? {
        if let c = inCorso { return await c.value }
        let t = Task { await self.scarica() }
        inCorso = t
        defer { inCorso = nil }
        return await t.value
    }

    private func scarica() async -> Set<String>? {
        await Spunte.unico.invia()
        guard await Self.stato() == "si" else { return nil }
        guard let (stato, d) = try? await Sito.chiama("api/notifiche/piano?attive=1"), stato == 200, let p = try? JSONDecoder().decode(Piano.self, from: d) else { return nil }
        // le spunte ancora in coda valgono già
        let coda = await Spunte.unico.coda
        let fatti = Set(p.fatti).union(coda.filter { $0.azione != "togli" }.map(\.id)).subtracting(coda.filter { $0.azione == "togli" }.map(\.id))
        let voci = p.voci.filter { !fatti.contains(Self.obiettivo($0.id)) }
        let previsti = Set(voci.map { Self.prefisso + $0.id })
        let vecchi = await Self.centro.pendingNotificationRequests().map(\.identifier).filter {
            $0.hasPrefix(Self.prefisso) && !previsti.contains($0) || $0.hasPrefix(Self.dopo) && fatti.contains(Self.obiettivo(String($0.dropFirst(Self.dopo.count))))
        }
        Self.centro.removePendingNotificationRequests(withIdentifiers: vecchi)
        for v in voci {
            guard let quando = Self.quando(v), Calendar.current.date(from: quando) ?? .distantPast > .now else { continue }
            let c = UNMutableNotificationContent()
            c.title = v.titolo
            c.body = v.testo
            c.sound = .default
            c.categoryIdentifier = v.cat
            c.userInfo = ["url": v.url, "id": v.id]
            c.threadIdentifier = v.cat == "apri" ? "mylife" : "obiettivi"
            try? await Self.centro.add(UNNotificationRequest(identifier: Self.prefisso + v.id, content: c, trigger: UNCalendarNotificationTrigger(dateMatching: quando, repeats: false)))
        }
        // via dal Centro Notifiche quelle delle cose già fatte
        let arrivate = await Self.centro.deliveredNotifications().map(\.request)
        Self.centro.removeDeliveredNotifications(withIdentifiers: arrivate.filter { ($0.content.userInfo["id"] as? String).map { fatti.contains(Self.obiettivo($0)) } ?? false }.map(\.identifier))
        return fatti
    }

    /// '2026-12-28.lettura.2' → '2026-12-28.lettura'
    nonisolated private static func obiettivo(_ id: String) -> String { id.split(separator: ".").prefix(2).joined(separator: ".") }

    private static func quando(_ v: Piano.Voce) -> DateComponents? {
        let g = v.data.split(separator: "-").compactMap { Int($0) }, o = v.ora.split(separator: ":").compactMap { Int($0) }
        guard g.count == 3, o.count == 2 else { return nil }
        return DateComponents(year: g[0], month: g[1], day: g[2], hour: o[0], minute: o[1])
    }

    // ---- aggiornamento ad app chiusa: decide iOS quando, di solito qualche volta al giorno

    nonisolated static func prenota() {
        let r = BGAppRefreshTaskRequest(identifier: compito)
        r.earliestBeginDate = .now.addingTimeInterval(3 * 3600)
        try? BGTaskScheduler.shared.submit(r)
    }
}

extension Avvisi: UNUserNotificationCenterDelegate {
    /// con l'app aperta: recupero e timer li segnala già la pagina, e una cosa appena fatta non va ricordata
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions {
        if [Recupero.avviso, TimerStudio.avviso].contains(n.request.identifier) { return [] }
        if let id = n.request.content.userInfo["id"] as? String, let fatti = await aggiorna(), fatti.contains(Self.obiettivo(id)) { return [] }
        return [.banner, .list, .sound]
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive r: UNNotificationResponse) async {
        let c = r.notification.request.content, id = c.userInfo["id"] as? String
        switch r.actionIdentifier {
        case "fatta", "salta":
            guard let id else { return }
            let ob = Self.obiettivo(id)
            await Spunte.unico.aggiungi(ob, r.actionIdentifier)
            // gli altri promemoria della stessa cosa non servono più, anche se manca la rete
            Self.centro.removePendingNotificationRequests(withIdentifiers: await Self.centro.pendingNotificationRequests().filter { ($0.content.userInfo["id"] as? String).map { Self.obiettivo($0) == ob } ?? false }.map(\.identifier))
            await Spunte.unico.invia()
            await aggiorna()
            cambiato()
            WidgetCenter.shared.reloadAllTimelines()
        case "dopo":
            guard let id, let n = c.mutableCopy() as? UNMutableNotificationContent else { return }
            try? await Self.centro.add(UNNotificationRequest(identifier: Self.dopo + id, content: n, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 3600, repeats: false)))
        case UNNotificationDefaultActionIdentifier:
            if let p = c.userInfo["url"] as? String { daAprire = apri(p) }
        default: break
        }
    }
}

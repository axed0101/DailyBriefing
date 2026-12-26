import AppIntents
import WidgetKit

/// «Aggiungi una sigaretta a MyLife» e «Cosa devo fare oggi con MyLife»: Siri, Comandi Rapidi e tasto Azione, senza configurare niente.
struct SigarettaConSiri: AppIntent {
    static var title: LocalizedStringResource = "Aggiungi una sigaretta"
    static var description = IntentDescription("Segna in MyLife una sigaretta fumata adesso.")
    func perform() async throws -> some IntentResult & ProvidesDialog {
        await ContoFumo.unico.aggiungi()
        try? await ContoFumo.unico.allinea()
        WidgetCenter.shared.reloadTimelines(ofKind: "fumo")
        guard let f = await ContoFumo.unico.conto(.now) else { return .result(dialog: "Segnata.") }
        return .result(dialog: IntentDialog(stringLiteral: f.libero ? "Segnata: \(f.n) oggi." : "Segnata: \(f.n) di \(f.limite). \(f.frase)."))
    }
}

struct CosaMancaOggi: AppIntent {
    static var title: LocalizedStringResource = "Cosa manca oggi"
    static var description = IntentDescription("Dice gli obiettivi di oggi ancora da fare in MyLife.")
    func perform() async throws -> some IntentResult & ProvidesDialog {
        do {
            let r = try await Riepilogo.scarica(), da = r.voci.filter { $0.come == .daFare }.map { $0.titolo ?? $0.n }
            return .result(dialog: IntentDialog(stringLiteral: da.isEmpty ? "Per oggi hai finito." : (da.count == 1 ? "Ti manca " : "Ti mancano ") + da.formatted(.list(type: .and).locale(Locale(identifier: "it_IT"))) + "."))
        } catch Riepilogo.Problema.accesso { return .result(dialog: "Prima apri MyLife e accedi.") }
        catch { return .result(dialog: "Non riesco a collegarmi a MyLife.") }
    }
}

struct Scorciatoie: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: SigarettaConSiri(), phrases: ["Aggiungi una sigaretta a \(.applicationName)", "Aggiungi una sigaretta su \(.applicationName)", "Segna una sigaretta su \(.applicationName)"], shortTitle: "Aggiungi sigaretta", systemImageName: "plus.circle.fill")
        AppShortcut(intent: CosaMancaOggi(), phrases: ["Cosa devo fare oggi con \(.applicationName)", "Cosa manca oggi su \(.applicationName)", "Cosa mi manca su \(.applicationName)"], shortTitle: "Cosa manca oggi", systemImageName: "checklist")
    }
}

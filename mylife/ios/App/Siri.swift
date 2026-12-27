import AppIntents
import Foundation
import WidgetKit

// Siri, Comandi Rapidi e tasto Azione, senza configurare niente. Le frasi devono contenere il nome dell'app: lo vuole Apple.

/// «Chiedi a MyLife»: Siri domanda, tu parli liberamente, l'assistente sul sito capisce ed esegue (src/chiedi.js).
struct ChiediAMyLife: AppIntent {
    static var title: LocalizedStringResource = "Chiedi a MyLife"
    static var description = IntentDescription("Segna quello che hai fatto o rispondi a una domanda, a parole tue.")
    @Parameter(title: "Cosa", requestValueDialog: "Dimmi") var cosa: String
    /// le ultime battute, per capire «anche ieri» o la risposta a una domanda
    @MainActor private static var storia: (quando: Date, battute: [[String]]) = (.distantPast, [])

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        struct Domanda: Encodable { var testo: String, storia: [[String]], esegui = true }
        struct Risposta: Decodable { var testo: String, domanda: Bool?, cambiato: Bool? }
        if Date.now.timeIntervalSince(Self.storia.quando) > 300 { Self.storia.battute = [] }
        guard let (stato, d) = try? await Sito.chiama("api/chiedi", corpo: try JSONEncoder().encode(Domanda(testo: cosa, storia: Self.storia.battute)), attesa: 25) else {
            return .result(dialog: Accesso.leggi() == nil ? "Prima apri MyLife e accedi." : "Non riesco a collegarmi a MyLife.")
        }
        guard stato == 200, let r = try? JSONDecoder().decode(Risposta.self, from: d) else { return .result(dialog: "L'assistente adesso non risponde. Riprova tra poco.") }
        Self.storia = (.now, Array((Self.storia.battute + [["io", cosa], ["lei", r.testo]]).suffix(8)))
        if r.cambiato == true {
            WidgetCenter.shared.reloadAllTimelines()
            Task { await Spunte.dopo?() } // i promemoria delle cose fatte non servono più, quelli nuovi si programmano
        }
        if r.domanda == true { throw $cosa.needsValueError(IntentDialog(stringLiteral: r.testo)) }
        return .result(dialog: IntentDialog(stringLiteral: r.testo))
    }
}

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
        AppShortcut(intent: ChiediAMyLife(), phrases: [
            "Chiedi a \(.applicationName)", "Di' a \(.applicationName)", "Dì a \(.applicationName)", "Parla con \(.applicationName)", "Segna su \(.applicationName)", "Aggiungi a \(.applicationName)", "Assistente \(.applicationName)",
        ], shortTitle: "Chiedi a MyLife", systemImageName: "sparkles")
        AppShortcut(intent: SigarettaConSiri(), phrases: [
            "Aggiungi una sigaretta su \(.applicationName)", "Aggiungi una sigaretta a \(.applicationName)", "Aggiungi sigaretta su \(.applicationName)", "Segna una sigaretta su \(.applicationName)", "Sigaretta su \(.applicationName)", "Ho fumato una sigaretta \(.applicationName)", "\(.applicationName) aggiungi una sigaretta", "\(.applicationName) sigaretta",
        ], shortTitle: "Aggiungi sigaretta", systemImageName: "plus.circle.fill")
        AppShortcut(intent: CosaMancaOggi(), phrases: [
            "Cosa mi manca su \(.applicationName)", "Cosa manca oggi su \(.applicationName)", "Cosa devo fare oggi su \(.applicationName)", "Cosa devo fare oggi con \(.applicationName)", "\(.applicationName) cosa mi manca",
        ], shortTitle: "Cosa manca oggi", systemImageName: "checklist")
    }
}

import Foundation
import FoundationModels

/// «Chiedi»: quando la pagina non capisce una frase, la interpreta il modello di Apple sull'iPhone (iOS 26, con Apple Intelligence).
/// Restituisce solo una scelta tra quelle previste: a eseguirla, e a controllarla, è la pagina (daAI in public/chiedi.js).
enum Chiedi {
    static func interpreta(_ testo: String, obiettivi: [String]) async -> [String: Any]? {
        guard #available(iOS 26.0, *), case .available = SystemLanguageModel.default.availability else { return nil }
        let oggi = Date.now.formatted(.iso8601.year().month().day())
        let sessione = LanguageModelSession(instructions: """
            Trasformi una frase in italiano in un comando per un'app personale di abitudini. Non rispondi alla frase e non inventi: \
            se nessun comando corrisponde scegli «nessuna». Oggi è \(oggi). Obiettivi dell'utente: \(obiettivi.prefix(30).joined(separator: ", ")).
            """)
        guard let r = try? await sessione.respond(to: testo, generating: Comando.self).content, r.azione != "nessuna" else { return nil }
        return ["azione": r.azione, "soggetto": r.soggetto, "giorno": r.giorno, "numero": r.numero, "periodo": r.periodo, "testo": r.testo]
    }
}

@available(iOS 26.0, *)
@Generable
struct Comando {
    @Guide(description: "fatto = segnare un obiettivo come fatto o aggiungere una quantità; salta = saltarlo; sigaretta = aggiungere sigarette; limite = cambiare il limite di sigarette; sposta_allenamento; scadenza = ricordare qualcosa in una data; timer = iniziare a studiare; manca = cosa resta da fare oggi; domanda = chiedere un dato",
           .anyOf(["fatto", "salta", "sigaretta", "limite", "sposta_allenamento", "scadenza", "timer", "manca", "domanda", "nessuna"]))
    var azione: String
    @Guide(description: "Nome esatto dell'obiettivo, oppure per una domanda: sigarette, sonno, peso, umore, fatturato, miglia. Vuoto se non serve")
    var soggetto: String
    @Guide(description: "Giorno nel formato AAAA-MM-GG, vuoto se non detto")
    var giorno: String
    @Guide(description: "Quantità detta, i tempi in minuti; 0 se non detta")
    var numero: Double
    @Guide(description: "Per una domanda: oggi, ieri, settimana, settimana scorsa, mese, mese scorso, anno. Altrimenti vuoto")
    var periodo: String
    @Guide(description: "Per una scadenza: che cosa ricordare, in poche parole. Altrimenti vuoto")
    var testo: String
}

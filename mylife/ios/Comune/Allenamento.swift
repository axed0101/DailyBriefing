import ActivityKit
import Foundation

/// L'allenamento in corso, mostrato sulla schermata di blocco e nella Dynamic Island (Widget/AttivitaAllenamento.swift).
struct Allenamento: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        /// il recupero in corso; nil tra una serie e l'altra
        var recupero: Intervallo?
        var esercizio = ""
        var prossimo = ""
    }
    struct Intervallo: Codable, Hashable {
        var inizio: Date
        var fine: Date
        var range: ClosedRange<Date> { min(inizio, fine)...fine }
    }
    var titolo: String
    var inizio: Date
}

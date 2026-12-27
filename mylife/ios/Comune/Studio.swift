import ActivityKit
import Foundation

/// Il timer di studio sulla schermata di blocco e nella Dynamic Island (Widget/AttivitaStudio.swift).
struct Studio: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var pausa: Bool
        var inizio: Date
        var fine: Date
        var range: ClosedRange<Date> { min(inizio, fine)...fine }
    }
    var nome: String
}

import Foundation
import HealthKit

/// Ore di sonno e peso da Apple Salute, per il check-in dell'allenamento. Solo lettura, e solo quando la pagina li chiede.
enum Salute {
    private static let archivio = HKHealthStore()
    private static let sonno = HKCategoryType(.sleepAnalysis), peso = HKQuantityType(.bodyMass)

    /// giorno 'AAAA-MM-GG' → {data, sonno, peso, pesoData, fonte} nel formato di gxSalute (public/allenamento.js); nil se non c'è niente
    static func leggi(_ giorno: String) async -> [String: Any]? {
        guard HKHealthStore.isHealthDataAvailable(), let inizio = mezzanotte(giorno) else { return nil }
        do { try await archivio.requestAuthorization(toShare: [], read: [sonno, peso]) } catch { return nil }
        // la notte che finisce quel giorno: dalle 18 della sera prima alle 14
        let c = Calendar.current
        guard let sera = c.date(byAdding: .hour, value: -6, to: inizio), let dopo = c.date(bySettingHour: 14, minute: 0, second: 0, of: inizio) else { return nil }
        var esito: [String: Any] = [:]
        let fasi = (try? await HKSampleQueryDescriptor(predicates: [.categorySample(type: sonno, predicate: HKQuery.predicateForSamples(withStart: sera, end: dopo))],
                                                      sortDescriptors: [SortDescriptor(\.startDate)]).result(for: archivio)) ?? []
        let dormito = fasi.filter { HKCategoryValueSleepAnalysis(rawValue: $0.value).map { HKCategoryValueSleepAnalysis.allAsleepValues.contains($0) } ?? false }
        let ore = unisci(dormito.map { (max($0.startDate, sera), min($0.endDate, dopo)) }) / 3600
        if ore > 0 {
            esito["sonno"] = (ore * 60).rounded() / 60 // al minuto
            esito["fonte"] = dormito.last?.sourceRevision.source.name
        }
        let pesate = (try? await HKSampleQueryDescriptor(predicates: [.quantitySample(type: peso)], sortDescriptors: [SortDescriptor(\.startDate, order: .reverse)], limit: 1).result(for: archivio)) ?? []
        if let p = pesate.first { // l'ultima pesata, da qualunque bilancia o app
            esito["peso"] = (p.quantity.doubleValue(for: .gramUnit(with: .kilo)) * 10).rounded() / 10
            let g = c.dateComponents([.year, .month, .day], from: p.startDate)
            esito["pesoData"] = String(format: "%04d-%02d-%02d", g.year!, g.month!, g.day!)
        }
        guard !esito.isEmpty else { return nil }
        esito["data"] = giorno
        return esito
    }

    /// sonno e peso di ogni giorno, per i grafici: {'AAAA-MM-GG': {sonno: ore, peso: kg}}
    static func storia(giorni: Int) async -> [String: [String: Double]] {
        guard HKHealthStore.isHealthDataAvailable() else { return [:] }
        do { try await archivio.requestAuthorization(toShare: [], read: [sonno, peso]) } catch { return [:] }
        let c = Calendar.current, oggi = c.startOfDay(for: .now)
        guard let primo = c.date(byAdding: .day, value: 1 - giorni, to: oggi), let sera = c.date(byAdding: .hour, value: -6, to: primo) else { return [:] }
        func chiave(_ d: Date) -> String { let g = c.dateComponents([.year, .month, .day], from: d); return String(format: "%04d-%02d-%02d", g.year!, g.month!, g.day!) }
        var esito: [String: [String: Double]] = [:]
        let fasi = (try? await HKSampleQueryDescriptor(predicates: [.categorySample(type: sonno, predicate: HKQuery.predicateForSamples(withStart: sera, end: .now))],
                                                      sortDescriptors: [SortDescriptor(\.startDate)]).result(for: archivio)) ?? []
        let dormito = fasi.filter { HKCategoryValueSleepAnalysis(rawValue: $0.value).map { HKCategoryValueSleepAnalysis.allAsleepValues.contains($0) } ?? false }
        // una fase dopo le 18 è della notte che finisce il giorno dopo; i riposini del pomeriggio non contano
        var notti: [Date: [(Date, Date)]] = [:]
        for f in dormito {
            let ora = c.component(.hour, from: f.startDate), g = c.startOfDay(for: f.startDate)
            if ora >= 14 && ora < 18 { continue }
            guard let notte = ora >= 18 ? c.date(byAdding: .day, value: 1, to: g) : g else { continue }
            notti[notte, default: []].append((f.startDate, f.endDate))
        }
        for (g, l) in notti { let ore = unisci(l) / 3600; if ore > 0 { esito[chiave(g), default: [:]]["sonno"] = (ore * 60).rounded() / 60 } }
        let pesate = (try? await HKSampleQueryDescriptor(predicates: [.quantitySample(type: peso, predicate: HKQuery.predicateForSamples(withStart: primo, end: .now))],
                                                        sortDescriptors: [SortDescriptor(\.startDate)]).result(for: archivio)) ?? []
        for p in pesate { esito[chiave(p.startDate), default: [:]]["peso"] = (p.quantity.doubleValue(for: .gramUnit(with: .kilo)) * 10).rounded() / 10 } // resta l'ultima del giorno
        return esito
    }

    /// secondi coperti dagli intervalli, già in ordine d'inizio: quelli di Garmin e Apple Watch che si sovrappongono contano una volta
    static func unisci(_ l: [(Date, Date)]) -> TimeInterval {
        var totale: TimeInterval = 0, fin = Date.distantPast
        for (a, b) in l where b > max(a, fin) {
            totale += b.timeIntervalSince(max(a, fin))
            fin = b
        }
        return totale
    }

    private static func mezzanotte(_ s: String) -> Date? {
        let p = s.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return nil }
        return Calendar.current.date(from: DateComponents(year: p[0], month: p[1], day: p[2]))
    }
}

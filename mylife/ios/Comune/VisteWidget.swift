import AppIntents
import SwiftUI
import UIKit
import WidgetKit

// L'aspetto è quello di Oggi nell'app (progetto/DESIGN.md): stesse icone, stessi colori, stessi gradienti.
enum Tinta {
    static func rgb(_ v: UInt32) -> Color { Color(red: Double(v >> 16 & 255) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255) }
    static let sole = rgb(0xF3B52F), verde = rgb(0x4CC58C), testo = rgb(0xF1F5F8), grigio = rgb(0x9AA9B7)
    static let fondo = LinearGradient(colors: [rgb(0x1B2A39), rgb(0x0C131C)], startPoint: .topLeading, endPoint: .bottomTrailing)

    static func hex(_ s: String?) -> Color? {
        guard let s, s.hasPrefix("#"), s.count == 7, let v = UInt32(s.dropFirst(), radix: 16) else { return nil }
        return rgb(v)
    }
    /// la luce nell'angolo, una per colore (LUCE in public/nuova.js)
    static let luci: [String: UInt32] = [
        "#F3B52F": 0xF0A93A, "#5CC0E6": 0x2F9FD0, "#FF8F6B": 0xE46F4C, "#B7A2FF": 0x8B76E6, "#F28DB2": 0xDB6B9F, "#5CD0C0": 0x35ADA0, "#9CCB6B": 0x7DAA4F, "fatto": 0x2FA673,
    ]
}

/// lo sfondo del piccolo: scuro, con la luce del colore di ciò che c'è da fare. Il briefing è «Sole»
struct Luce: View {
    var r: Riepilogo
    var body: some View {
        let chiave = r.prossima.map { $0.col ?? "" } ?? (r.completo ? "fatto" : "")
        if let c = Tinta.luci[chiave] {
            let sole = chiave == "#F3B52F"
            GeometryReader { g in
                ZStack {
                    Tinta.rgb(sole ? 0x18263C : 0x1A2533)
                    RadialGradient(stops: sole
                        ? [.init(color: Tinta.rgb(c), location: 0), .init(color: Tinta.rgb(0xA8622F).opacity(0.4), location: 0.53), .init(color: Tinta.rgb(0xA8622F).opacity(0), location: 1)]
                        : [.init(color: Tinta.rgb(c).opacity(0.67), location: 0), .init(color: Tinta.rgb(c).opacity(0), location: 1)],
                        center: .topTrailing, startRadius: 0, endRadius: g.size.width * (sole ? 0.85 : 1.05))
                }
            }
        } else { Tinta.fondo }
    }
}

/// lo sfondo del widget Fumo: grigio, rosso oltre il limite
struct LuceFumo: View {
    var oltre: Bool
    var body: some View {
        GeometryReader { g in
            ZStack {
                Tinta.rgb(0x1A2533)
                RadialGradient(colors: [Tinta.rgb(oltre ? 0xE46F4C : 0x8FA9C2).opacity(0.62), .clear], center: .topTrailing, startRadius: 0, endRadius: g.size.width * 1.05)
            }
        }
    }
}

func apri(_ percorso: String) -> URL { URL(string: "mylife://apri" + percorso.replacingOccurrences(of: "/#", with: "/!"))! }

/// l'icona scelta nell'app, nel suo colore; se il sito non la manda, l'emoji
struct Icona: View {
    var v: Riepilogo.Voce
    var lato: CGFloat
    var colore: Color?
    var body: some View {
        if let ic = v.ic, UIImage(named: "ic-" + ic) != nil {
            Image("ic-" + ic).resizable().frame(width: lato, height: lato).foregroundStyle(colore ?? Tinta.hex(v.col) ?? Tinta.testo)
        } else { Text(v.e).font(.system(size: lato * 0.85)).frame(width: lato, height: lato) }
    }
}

struct Anello: View {
    var r: Riepilogo
    var lato: CGFloat
    var body: some View {
        let spessore = lato * 0.11
        ZStack {
            Circle().stroke(Tinta.testo.opacity(0.13), lineWidth: spessore)
            Circle().trim(from: 0, to: CGFloat(r.pct) / 100)
                .stroke(r.completo ? Tinta.verde : Tinta.sole, style: StrokeStyle(lineWidth: spessore, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .widgetAccentable()
            Text("\(r.pct)%").font(.system(size: lato * 0.25, weight: .bold)).foregroundStyle(Tinta.testo)
        }
        .padding(spessore / 2)
        .frame(width: lato, height: lato)
        .accessibilityElement()
        .accessibilityLabel("Fatto il \(r.pct) per cento")
    }
}

struct Fiamma: View {
    var r: Riepilogo
    var corta = true
    var colore: Color?
    var body: some View {
        HStack(spacing: 3) {
            Image("ic-flame").resizable().frame(width: 15, height: 15)
            Text("\(r.serie)" + (corta ? "" : r.serie == 1 ? " giorno" : " giorni")).font(.system(size: 13, weight: .bold))
        }
        .foregroundStyle(colore ?? (r.serie > 0 ? Tinta.sole : Tinta.grigio))
        .accessibilityElement()
        .accessibilityLabel("Giorni di fila: \(r.serie)")
    }
}

struct Settimana: View {
    var r: Riepilogo
    var altezza: CGFloat
    var body: some View {
        HStack(alignment: .bottom, spacing: 0) {
            ForEach(r.questaSettimana) { g in
                VStack(spacing: 3) {
                    Capsule().fill((g.pct ?? 0) == 0 ? Tinta.testo.opacity(0.13) : g.pct! >= 100 ? Tinta.verde : Tinta.sole)
                        .frame(width: 7, height: max(7, altezza * CGFloat(g.pct ?? 0) / 100))
                    Text(g.iniziale).font(.system(size: 10, weight: g.data == r.data ? .bold : .regular))
                        .foregroundStyle(g.data == r.data ? Tinta.testo : Tinta.grigio)
                }
                .frame(maxWidth: .infinity)
            }
        }
        .accessibilityElement()
        .accessibilityLabel("Questa settimana, da lunedì a domenica")
    }
}

struct Riga: View {
    var v: Riepilogo.Voce
    var corpo: CGFloat
    var giorno: String
    var body: some View {
        HStack(spacing: 7) {
            Link(destination: apri(v.apre ?? "/#/")) {
                HStack(spacing: 7) {
                    Icona(v: v, lato: corpo + 3)
                    Text(v.n).font(.system(size: corpo, weight: .semibold)).lineLimit(1)
                        .foregroundStyle(v.come == .daFare ? Tinta.testo : Tinta.grigio)
                    Spacer(minLength: 4)
                    if v.come == .daFare, let a = v.avanzamento {
                        Text(a).font(.system(size: corpo - 1, weight: .medium)).monospacedDigit().foregroundStyle(Tinta.grigio).fixedSize()
                    }
                }
                .frame(maxHeight: .infinity)
                .contentShape(Rectangle())
            }
            // le cose «fatto o no» si spuntano dal widget; le altre si aprono
            if v.spunta == true, v.come != .saltato {
                Button(intent: SpuntaObiettivo(id: "\(giorno).\(v.id)", fatto: v.come != .fatto)) {
                    segno.frame(width: corpo + 24, alignment: .trailing).frame(maxHeight: .infinity).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(v.come == .fatto ? "Togli la spunta a \(v.n)" : "Segna \(v.n) come fatto")
            } else {
                Link(destination: apri(v.apre ?? "/#/")) { segno }
                    .accessibilityLabel(v.come == .fatto ? "fatto" : v.come == .saltato ? "saltato" : "da fare")
            }
        }
        .frame(maxHeight: corpo * 2.6) // con pochi obiettivi le righe restano vicine
    }
    private var segno: some View {
        Image(systemName: v.come == .fatto ? "checkmark.circle.fill" : v.come == .saltato ? "forward.end.circle" : v.spunta == true ? "circle" : "chevron.right")
            .font(.system(size: v.come == .daFare && v.spunta != true ? corpo - 2 : corpo + 2, weight: v.come == .daFare && v.spunta != true ? .semibold : .regular))
            .foregroundStyle(v.come == .fatto ? Tinta.verde : Tinta.grigio.opacity(v.come == .saltato ? 0.7 : 1))
            .frame(width: corpo + 5)
    }
}

struct Elenco: View {
    var r: Riepilogo
    var massimo: Int
    var corpo: CGFloat
    var posto = Alignment.center
    var body: some View {
        let tutte = r.inOrdine, qui = tutte.count > massimo ? Array(tutte.prefix(massimo - 1)) : tutte
        VStack(spacing: 0) {
            ForEach(qui) { Riga(v: $0, corpo: corpo, giorno: r.data) }
            if qui.count < tutte.count {
                Link(destination: apri("/#/")) {
                    Text("+ altri \(tutte.count - qui.count)").font(.system(size: corpo, weight: .semibold)).foregroundStyle(Tinta.grigio)
                        .frame(maxWidth: .infinity, maxHeight: corpo * 2.6, alignment: .leading)
                }
            }
        }
        .frame(maxHeight: .infinity, alignment: posto)
    }
}

/// la prossima cosa da fare, con la luce del suo colore
struct Piccolo: View {
    var r: Riepilogo
    var ora: Date = .now
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .top) {
                segno
                Spacer(minLength: 0)
                Fiamma(r: r, colore: .white)
            }
            Spacer(minLength: 6)
            Text(sopra).font(.system(size: 13, weight: .medium)).foregroundStyle(.white.opacity(0.8))
            Text(titolo).font(.system(size: 18, weight: .bold)).foregroundStyle(.white).lineLimit(2).minimumScaleFactor(0.8)
            if let sotto { Text(sotto).font(.system(size: 13)).foregroundStyle(.white.opacity(0.8)).lineLimit(1).minimumScaleFactor(0.8) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    @ViewBuilder private var segno: some View {
        if let v = r.prossima {
            if let f = v.frazione, v.obj != nil {
                ZStack {
                    Circle().stroke(.white.opacity(0.2), lineWidth: 5)
                    Circle().trim(from: 0, to: f).stroke(Tinta.sole, style: StrokeStyle(lineWidth: 5, lineCap: .round)).rotationEffect(.degrees(-90)).widgetAccentable()
                    Icona(v: v, lato: 17, colore: .white)
                }
                .padding(2.5).frame(width: 42, height: 42)
            } else { Icona(v: v, lato: 32, colore: .white.opacity(0.85)) }
        } else { Image("ic-circle-check-big").resizable().frame(width: 32, height: 32).foregroundStyle(.white.opacity(0.85)) }
    }
    private var sopra: String {
        guard let v = r.prossima else { return r.completo ? "Per oggi hai finito" : "Oggi" }
        let c = Riepilogo.roma.dateComponents([.hour, .minute], from: ora)
        guard let quando = v.ora, quando > String(format: "%02d:%02d", c.hour!, c.minute!), (v.frazione ?? 0) == 0 else { return "Adesso" }
        return "Alle \(quando)"
    }
    private var titolo: String {
        guard let v = r.prossima else { return !r.completo ? "Niente in programma" : r.serie > 1 ? "\(r.serie) giorni di fila" : "Tutto fatto" }
        return v.titolo ?? v.n
    }
    private var sotto: String? { r.prossima.flatMap { $0.dettaglio ?? ($0.titolo != nil ? $0.n : nil) } }
}

struct Medio: View {
    var r: Riepilogo
    var body: some View {
        HStack(spacing: 18) {
            VStack(spacing: 0) {
                Anello(r: r, lato: 66)
                Spacer(minLength: 3).frame(maxHeight: 5)
                HStack(spacing: 8) {
                    Text("\(r.fatti) di \(r.totale)").font(.system(size: 13, weight: .bold)).foregroundStyle(Tinta.testo)
                    Fiamma(r: r)
                }
                Spacer(minLength: 6)
                Settimana(r: r, altezza: 14)
            }
            .frame(width: 96)
            Elenco(r: r, massimo: 6, corpo: 13)
        }
    }
}

struct Grande: View {
    var r: Riepilogo
    var body: some View {
        VStack(spacing: 12) {
            HStack(spacing: 14) {
                Anello(r: r, lato: 78)
                VStack(alignment: .leading, spacing: 2) {
                    Text("Oggi").font(.system(size: 13)).foregroundStyle(Tinta.grigio)
                    Text("\(r.fatti) di \(r.totale)").font(.system(size: 24, weight: .bold)).foregroundStyle(Tinta.testo)
                    Fiamma(r: r, corta: false)
                }
                .fixedSize()
                Spacer(minLength: 0)
                Settimana(r: r, altezza: 44).frame(width: 112)
            }
            Rectangle().fill(Tinta.testo.opacity(0.08)).frame(height: 1)
            Elenco(r: r, massimo: 8, corpo: 15, posto: .top)
            if let l = r.libro {
                Link(destination: apri("/#/studio/lettura")) {
                    HStack(spacing: 7) {
                        Text("In lettura").foregroundStyle(Tinta.grigio)
                        Text(l).fontWeight(.semibold).foregroundStyle(Tinta.testo).lineLimit(1)
                        Spacer(minLength: 0)
                    }
                    .font(.system(size: 13)).padding(.horizontal, 12).padding(.vertical, 9)
                    .background(Tinta.testo.opacity(0.07), in: RoundedRectangle(cornerRadius: 12))
                }
            }
        }
    }
}

struct Messaggio: View {
    var titolo, testo: String
    var body: some View {
        VStack(spacing: 4) {
            Text(titolo).font(.system(size: 17, weight: .bold)).foregroundStyle(Tinta.testo)
            Text(testo).font(.system(size: 13)).foregroundStyle(Tinta.grigio)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

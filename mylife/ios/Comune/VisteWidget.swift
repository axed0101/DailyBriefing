import SwiftUI
import WidgetKit

// L'aspetto è quello della home di MyLife: blu notte, anello giallo, 🔥, spunte verdi.
enum Tinta {
    static func rgb(_ v: UInt32) -> Color { Color(red: Double(v >> 16 & 255) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255) }
    static let sole = rgb(0xF3B52F), verde = rgb(0x4CC58C), mare = rgb(0x4FB3D9), testo = rgb(0xF1F5F8), grigio = rgb(0x9AA9B7)
    static let fondo = LinearGradient(colors: [rgb(0x1A2838), rgb(0x0D151D)], startPoint: .topLeading, endPoint: .bottomTrailing)
}

func apri(_ percorso: String) -> URL { URL(string: "mylife://apri" + percorso.replacingOccurrences(of: "/#", with: "/!"))! }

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
    var body: some View {
        Text("🔥 \(r.serie)" + (corta ? "" : r.serie == 1 ? " giorno" : " giorni"))
            .font(.system(size: 13, weight: .bold)).foregroundStyle(r.serie > 0 ? Tinta.sole : Tinta.grigio)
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
    var body: some View {
        Link(destination: apri(v.apre)) {
            HStack(spacing: 7) {
                Text(v.e).font(.system(size: corpo))
                Text(v.n).font(.system(size: corpo, weight: .semibold)).lineLimit(1)
                    .foregroundStyle(v.come == .daFare ? Tinta.testo : Tinta.grigio)
                Spacer(minLength: 4)
                if v.come == .daFare, let a = v.avanzamento {
                    Text(a).font(.system(size: corpo - 1, weight: .medium)).monospacedDigit().foregroundStyle(Tinta.mare).fixedSize()
                }
                Image(systemName: v.come == .fatto ? "checkmark.circle.fill" : v.come == .saltato ? "forward.end.circle" : "circle")
                    .font(.system(size: corpo + 2))
                    .foregroundStyle(v.come == .fatto ? Tinta.verde : Tinta.grigio.opacity(v.come == .saltato ? 0.7 : 1))
                    .accessibilityLabel(v.come == .fatto ? "fatto" : v.come == .saltato ? "saltato" : "da fare")
            }
            .frame(maxHeight: .infinity)
            .contentShape(Rectangle())
        }
    }
}

struct Elenco: View {
    var r: Riepilogo
    var massimo: Int
    var corpo: CGFloat
    var body: some View {
        let tutte = r.inOrdine, qui = tutte.count > massimo ? Array(tutte.prefix(massimo - 1)) : tutte
        VStack(spacing: 0) {
            ForEach(qui) { Riga(v: $0, corpo: corpo) }
            if qui.count < tutte.count {
                Link(destination: apri("/#/obiettivi")) {
                    Text("+ altri \(tutte.count - qui.count)").font(.system(size: corpo, weight: .semibold)).foregroundStyle(Tinta.grigio)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                }
            }
        }
    }
}

struct Piccolo: View {
    var r: Riepilogo
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .top) {
                Anello(r: r, lato: 72)
                Spacer(minLength: 0)
                Fiamma(r: r)
            }
            Spacer(minLength: 6)
            Text("\(r.fatti) di \(r.totale)").font(.system(size: 20, weight: .bold)).foregroundStyle(Tinta.testo)
            Text(prossima).font(.system(size: 13)).foregroundStyle(Tinta.grigio).lineLimit(1)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
    var prossima: String {
        if r.completo { return "Tutto fatto" }
        return r.inOrdine.first.map { "Ora: \($0.n)" } ?? ""
    }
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
            Elenco(r: r, massimo: 8, corpo: 15)
            if let l = r.libro {
                Link(destination: apri("/#/lettura")) {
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

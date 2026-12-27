import XCTest

// Accesso, home, chiusura dell'app, rete staccata, riapertura: MyLife e il briefing devono aprirsi lo stesso.
// Il server di prova è mylife/ios/server_prova.py.
final class ProvaMyLife: XCTestCase {
    let base = "http://localhost:8787"

    func rete(_ stato: String) async throws { _ = try await URLSession.shared.data(from: URL(string: "\(base)/__\(stato)")!) }

    @MainActor func foto(_ nome: String) {
        let f = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        f.name = nome
        f.lifetime = .keepAlways
        add(f)
    }

    @MainActor func testAccessoEPoiSenzaRete() async throws {
        continueAfterFailure = false
        try await rete("acceso")
        let app = XCUIApplication()
        app.launchEnvironment["MYLIFE_URL"] = "\(base)/"
        app.launch()
        let password = app.webViews.secureTextFields.firstMatch
        XCTAssertTrue(password.waitForExistence(timeout: 180), "manca la pagina di accesso")
        password.tap()
        password.typeText("prova")
        app.webViews.buttons["Entra"].tap()
        let home = app.webViews.staticTexts.containing(NSPredicate(format: "label CONTAINS[c] 'Progressi'")).firstMatch
        let entrato = home.waitForExistence(timeout: 90)
        if !entrato { foto("0-dopo-la-password"); print(app.debugDescription) }
        XCTAssertTrue(entrato, "la home non si apre")
        try await Task.sleep(nanoseconds: 8_000_000_000) // il tempo di salvare la copia
        foto("1-home")

        app.terminate()
        try await rete("spento")
        app.launch()
        foto("2-senza-rete-subito")
        try await Task.sleep(nanoseconds: 6_000_000_000)
        foto("3-senza-rete-dopo-6-secondi")
        let ok = home.waitForExistence(timeout: 90) // il simulatore di GitHub può essere molto lento a leggere la pagina
        foto("4-senza-rete-fine")
        XCTAssertTrue(ok, "senza rete la home non si apre")
        XCTAssertFalse(app.buttons["Riprova"].exists)
        try await rete("acceso")

        // i widget: con i dati d'esempio, poi con quelli veri del server (accesso preso dal portachiavi)
        for (v, nome) in [("esempio", "5-widget-esempio"), ("vera", "6-widget-server")] {
            app.terminate()
            app.launchEnvironment["MYLIFE_VETRINA"] = v
            app.launch()
            let pronta = app.staticTexts["vetrina pronta"].waitForExistence(timeout: 60)
            foto(nome)
            XCTAssertTrue(pronta, "widget \(v): \(app.staticTexts.firstMatch.label)")
        }
    }

    /// il «+» del widget Fumo conta sul server (usa l'accesso fatto nella prova precedente)
    @MainActor func testFumo() async throws {
        let app = XCUIApplication()
        app.launchEnvironment["MYLIFE_URL"] = "\(base)/"
        app.launchEnvironment["MYLIFE_VETRINA"] = "fumo"
        app.launch()
        XCTAssertTrue(app.staticTexts["conto 0"].waitForExistence(timeout: 40))
        for n in 1...2 {
            app.buttons["Aggiungi sigaretta"].firstMatch.tap()
            XCTAssertTrue(app.staticTexts["conto \(n)"].waitForExistence(timeout: 20))
        }
        foto("11-fumo")
        try await rete("spento")
        app.buttons["Aggiungi sigaretta"].firstMatch.tap()
        let senza = app.staticTexts["conto 3"].waitForExistence(timeout: 30)
        try await rete("acceso")
        XCTAssertTrue(senza, "senza rete non conta")
        try await Task.sleep(nanoseconds: 4_000_000_000)
        XCTAssertTrue(app.staticTexts["conto 3"].exists, "tornata la rete il conto cambia")
    }

    /// notifiche native: il piano del server, il timer di studio nell'isola, il tasto «Fatta» senza aprire l'app
    @MainActor func testAvvisi() async throws {
        let app = XCUIApplication(), casa = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        app.launchEnvironment["MYLIFE_URL"] = "\(base)/"
        app.launchEnvironment["MYLIFE_VETRINA"] = "avvisi"
        app.launch()
        for nome in ["Consenti", "Allow"] {
            let b = casa.buttons[nome]
            if b.waitForExistence(timeout: 8) { b.tap(); break }
        }
        XCTAssertTrue(app.staticTexts["piano pronto"].waitForExistence(timeout: 40), app.staticTexts.firstMatch.label)
        XCUIDevice.shared.press(.home)
        try await Task.sleep(nanoseconds: 2_500_000_000)
        foto("12-timer-studio")
        let striscia = casa.otherElements.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Upper Pull'")).firstMatch
        XCTAssertTrue(striscia.waitForExistence(timeout: 40), "la notifica non arriva")
        striscia.press(forDuration: 1.5)
        let fatta = casa.buttons["Fatta"]
        let c = fatta.waitForExistence(timeout: 10)
        foto("13-notifica-tasti")
        XCTAssertTrue(c, "mancano i tasti")
        fatta.tap()
        try await Task.sleep(nanoseconds: 4_000_000_000)
        app.activate()
        XCTAssertTrue(app.staticTexts["allenamento segnato"].waitForExistence(timeout: 30), "il tasto Fatta non segna")
    }

    /// Siri in italiano, dove il simulatore lo permette: la foto dice se riconosce la frase
    @MainActor func testSiri() async throws {
        let app = XCUIApplication()
        app.launchEnvironment["MYLIFE_URL"] = "\(base)/"
        app.launch()
        try await Task.sleep(nanoseconds: 6_000_000_000)
        for (i, frase) in ["Aggiungi una sigaretta su MyLife", "Cosa mi manca su MyLife", "Chiedi a MyLife"].enumerated() {
            XCUIDevice.shared.siriService.activate(voiceRecognitionText: frase)
            try await Task.sleep(nanoseconds: 9_000_000_000)
            foto("14-siri-\(i + 1)")
            XCUIDevice.shared.press(.home)
            try await Task.sleep(nanoseconds: 1_500_000_000)
        }
    }

    /// il recupero fuori dall'app: isola, schermata di blocco, avviso alla fine
    @MainActor func testRecupero() async throws {
        let app = XCUIApplication(), casa = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        app.launchEnvironment["MYLIFE_VETRINA"] = "recupero"
        app.launch()
        for nome in ["Consenti", "Allow"] {
            let b = casa.buttons[nome]
            if b.waitForExistence(timeout: 8) { b.tap(); break }
        }
        XCTAssertTrue(app.staticTexts["recupero avviato"].waitForExistence(timeout: 30))
        XCUIDevice.shared.press(.home)
        try await Task.sleep(nanoseconds: 3_000_000_000)
        foto("7-isola")
        casa.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.035)).press(forDuration: 1.2)
        try await Task.sleep(nanoseconds: 1_000_000_000)
        foto("8-isola-aperta")
        XCUIDevice.shared.press(.home)
        try await Task.sleep(nanoseconds: 1_000_000_000)
        casa.coordinate(withNormalizedOffset: CGVector(dx: 0.2, dy: 0.0)).press(forDuration: 0.05, thenDragTo: casa.coordinate(withNormalizedOffset: CGVector(dx: 0.2, dy: 0.95)))
        try await Task.sleep(nanoseconds: 2_000_000_000)
        foto("9-schermata-di-blocco")
        try await Task.sleep(nanoseconds: 70_000_000_000)
        foto("10-recupero-finito")
    }
}

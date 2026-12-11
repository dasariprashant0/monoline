// Tauri shell for the Monoline starter. `npm run tauri dev` opens the app.
// The `report` command serves the desktop smoke (scripts/install-smoke/desktop.ts) and is registered only when the
// app runs with MONOLINE_SMOKE=1: the smoke's web frontend checks itself in the web view and calls it once with its
// JSON result and exit code.

#[tauri::command]
fn report(app: tauri::AppHandle, json: String, code: i32) {
    println!("{json}");
    app.exit(code);
}

fn main() {
    let builder = tauri::Builder::default();
    let builder = if std::env::var("MONOLINE_SMOKE").as_deref() == Ok("1") {
        builder.invoke_handler(tauri::generate_handler![report])
    } else {
        builder
    };
    builder
        .run(tauri::generate_context!())
        .expect("error while running the Tauri app");
}

// Tauri shell for the Monoline starter. `npm run tauri dev` opens the app.
// The `report` command serves the desktop smoke (scripts/install-smoke/desktop.ts): there the web frontend carries a
// self-check in src/smoke.ts, runs it in the web view and calls `report` once with its JSON result and exit code.
// A normal build never calls it.

#[tauri::command]
fn report(app: tauri::AppHandle, json: String, code: i32) {
    println!("{json}");
    app.exit(code);
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![report])
        .run(tauri::generate_context!())
        .expect("error while running the Tauri app");
}

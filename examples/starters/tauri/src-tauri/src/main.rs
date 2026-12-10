// Tauri shell for the Monoline starter. `npm run tauri dev` opens the app.
// The `report` command serves the desktop smoke (scripts/install-smoke/desktop.ts): the web frontend, built with
// VITE_MONOLINE_SMOKE=1, checks itself in the web view and calls it once with its JSON result and exit code.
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
